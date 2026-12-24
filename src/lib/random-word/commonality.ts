function getNumberOfLetters(): string{
    const distribution: Record<string, number> = {
        "verycommon": 0.1,
        "common": 0.27,
        "moderate": 0.409,
        "uncommon": 0.22,
        "rare": 0.001
    };

    const random = Math.random();
    let cumulativeProbability = 0;

    for (const [value, probability] of Object.entries(distribution)) {
        cumulativeProbability += probability;

        if (random < cumulativeProbability) {
            return value;
        }
    }

    throw new Error("Invalid probability distribution");
}

export default getNumberOfLetters