import getNumberOfLetters from "./numberofletters";

async function getRandomWord(): Promise<string> {
  const numberOfLetters = getNumberOfLetters();
  const response = await fetch(
    `${import.meta.env.BASE_URL}data-random-word/${numberOfLetters}.json`,
  );

  if (!response.ok) {
    throw new Error(`Could not load words with ${numberOfLetters} letters`);
  }

  const data: unknown = await response.json();
  if (
    !Array.isArray(data) ||
    data.length === 0 ||
    !data.every((word): word is string => typeof word === "string")
  ) {
    throw new Error(`Invalid word data for ${numberOfLetters} letters`);
  }

  return data[Math.floor(Math.random() * data.length)];
}

export default getRandomWord;
