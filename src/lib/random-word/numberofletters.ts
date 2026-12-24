function getNumberOfLetters(): number{
    const distribution: Record<number, number> = {
        3: (101/4129),
        4: (408/4129),
        5: (700/4129),
        6: (698/4129),
        7: (784/4129),
        8: (466/4129),
        9: (357/4129),
        10: (168/4129),
        11: (107/4129),
        12: (88/4129),
        13: (180/4129),
        14: (24/4129),
        15: (48/4129),
    };

    const random = Math.random();
    let cumulativeProbability = 0;

    for (const [value, probability] of Object.entries(distribution)) {
        cumulativeProbability += probability;

        if (random < cumulativeProbability) {
        return Number(value);
        }
    }

    throw new Error("Invalid probability distribution");
}

export default getNumberOfLetters