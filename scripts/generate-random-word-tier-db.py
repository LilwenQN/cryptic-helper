#!/usr/bin/env python3
"""Build per-length word lists split by familiarity tier.

Usage:
    python generate-random-word-tier-db.py path/to/words.txt

The script downloads the English 2018 subtitle frequency list unless a local
list is provided with --frequency-list. The frequency file contains one
``word count`` pair per line and is expected to be sorted by descending count.

Frequency source:
    Hermit Dave, FrequencyWords, en_50k.txt (OpenSubtitles 2018)
    https://github.com/hermitdave/FrequencyWords
    The list's content is licensed CC BY-SA 4.0.
    https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt

Frequency rank is a proxy for familiarity, not a direct measure of word
recognition. Multi-word entries receive a rank penalty for each additional
token. The resulting arrays keep the same structure as the original lists.
"""

import argparse
import json
import re
import sys
import unicodedata
import urllib.error
import urllib.request
from pathlib import Path

MIN_LETTERS = 3
MAX_LETTERS = 15
FREQUENCY_URL = (
    "https://raw.githubusercontent.com/hermitdave/FrequencyWords/"
    "master/content/2018/en/en_50k.txt"
)

VERY_COMMON_MAX_RANK = 1_000
COMMON_MAX_RANK = 5_000
MODERATE_MAX_RANK = 20_000
UNCOMMON_MAX_RANK = 50_000
UNKNOWN_WORD_RANK = UNCOMMON_MAX_RANK + 1

TIERS = ("verycommon", "common", "moderate", "uncommon", "rare")
VALID = re.compile(r"[A-Za-z -]+")
WORD_TOKENS = re.compile(r"[a-z]+")


def normalise(line: str) -> str:
    """Turn every dash into "-", and collapse/trim all whitespace."""
    chars = (
        "-" if unicodedata.category(char) == "Pd" or char == "\u2212" else char
        for char in line
        if char != "\u00ad"
    )
    return " ".join("".join(chars).split())


def count_letters(phrase: str) -> int:
    return sum(char.isalpha() for char in phrase)


def build(
    lines: list[str],
) -> tuple[dict[int, dict[str, list[str]]], dict[str, int], list[tuple[int, str]]]:
    buckets = {
        size: {tier: [] for tier in TIERS}
        for size in range(MIN_LETTERS, MAX_LETTERS + 1)
    }
    seen: set[str] = set()
    skipped = {"blank": 0, "invalid characters": 0, "wrong length": 0, "duplicate": 0}
    words: list[tuple[int, str]] = []

    for line in lines:
        phrase = normalise(line)
        if not phrase:
            skipped["blank"] += 1
        elif not VALID.fullmatch(phrase):
            skipped["invalid characters"] += 1
        elif (size := count_letters(phrase)) not in buckets:
            skipped["wrong length"] += 1
        elif phrase.lower() in seen:
            skipped["duplicate"] += 1
        else:
            seen.add(phrase.lower())
            words.append((size, phrase))

    return buckets, skipped, words


def load_frequency_ranks(lines: list[str]) -> dict[str, int]:
    ranks = {}
    rank = 0
    for line_number, line in enumerate(lines, start=1):
        fields = line.split()
        if not fields:
            continue
        if len(fields) != 2 or not fields[1].isdigit():
            raise ValueError(f"Invalid frequency entry on line {line_number}: {line!r}")
        rank += 1
        ranks[fields[0].lower()] = rank
    if not ranks:
        raise ValueError("The frequency list is empty.")
    return ranks


def frequency_tier(phrase: str, ranks: dict[str, int]) -> str:
    tokens = WORD_TOKENS.findall(phrase.lower())
    if not tokens:
        rank = UNKNOWN_WORD_RANK
    else:
        rank = max(ranks.get(token, UNKNOWN_WORD_RANK) for token in tokens)
        rank *= 1 + 0.5 * (len(tokens) - 1)

    if rank <= VERY_COMMON_MAX_RANK:
        return "verycommon"
    if rank <= COMMON_MAX_RANK:
        return "common"
    if rank <= MODERATE_MAX_RANK:
        return "moderate"
    if rank <= UNCOMMON_MAX_RANK:
        return "uncommon"
    return "rare"


def read_frequency_text(path: Path | None) -> str:
    if path is not None:
        try:
            return path.read_text(encoding="utf-8-sig")
        except (OSError, UnicodeDecodeError) as error:
            raise ValueError(f"Could not read frequency list {path}: {error}") from error

    try:
        request = urllib.request.Request(
            FREQUENCY_URL,
            headers={"User-Agent": "cryptic-helper-word-tier-generator"},
        )
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.read().decode("utf-8")
    except (OSError, urllib.error.URLError, UnicodeDecodeError) as error:
        raise ValueError(f"Could not download frequency list from {FREQUENCY_URL}: {error}") from error


def parse_args() -> argparse.Namespace:
    default_output = Path(__file__).resolve().parents[1] / "public" / "data-random-word"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("words", type=Path, help="UTF-8 text file, one word or phrase per line")
    parser.add_argument(
        "--frequency-list",
        type=Path,
        help="use a local word/count frequency list instead of downloading it",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=default_output,
        help=f"directory for tier files (default: {default_output})",
    )
    parser.add_argument(
        "--overwrite",
        action="store_true",
        help="allow replacing existing <size>-<tier>.json files",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    try:
        source_text = args.words.read_text(encoding="utf-8-sig")
    except (OSError, UnicodeDecodeError) as error:
        sys.exit(f"Could not read {args.words} (it must be UTF-8 text): {error}")

    try:
        ranks = load_frequency_ranks(read_frequency_text(args.frequency_list).splitlines())
    except ValueError as error:
        sys.exit(error)

    buckets, skipped, words = build(source_text.splitlines())
    if not words:
        sys.exit("No valid words found; nothing was written.")

    for size, word in words:
        buckets[size][frequency_tier(word, ranks)].append(word)

    outputs = [
        args.output_dir / f"{size}-{tier}.json"
        for size in range(MIN_LETTERS, MAX_LETTERS + 1)
        for tier in TIERS
    ]
    existing = [path for path in outputs if path.exists()]
    if existing and not args.overwrite:
        names = ", ".join(path.name for path in existing[:5])
        more = " ..." if len(existing) > 5 else ""
        sys.exit(
            f"Refusing to overwrite existing tier files: {names}{more}. "
            "Use --overwrite to replace them."
        )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    total = 0
    for size in range(MIN_LETTERS, MAX_LETTERS + 1):
        for tier in TIERS:
            tier_words = buckets[size][tier]
            output = args.output_dir / f"{size}-{tier}.json"
            output.write_text(
                json.dumps(tier_words, separators=(",", ":")),
                encoding="utf-8",
            )
            total += len(tier_words)

    print(f"Wrote {total} entries across {len(outputs)} tier files to {args.output_dir.resolve()}")
    for size in range(MIN_LETTERS, MAX_LETTERS + 1):
        counts = ", ".join(f"{tier}: {len(buckets[size][tier])}" for tier in TIERS)
        print(f"  {size:>2} letters: {counts}")
    print("Skipped:", ", ".join(f"{key}: {value}" for key, value in skipped.items()))


if __name__ == "__main__":
    main()
