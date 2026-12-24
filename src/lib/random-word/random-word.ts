import getNumberOfLetters from "./numberofletters";
import getCommonality from "./commonality";

async function getRandomWord(): Promise<string> {
  const numberOfLetters = getNumberOfLetters();
  const commonality = getCommonality();
  const bucket = `${numberOfLetters}-${commonality}`;
  const response = await fetch(
    `${import.meta.env.BASE_URL}data-random-word/${bucket}.json`,
  );

  if (!response.ok) {
    throw new Error(`Could not load word bucket ${bucket}`);
  }

  const data: unknown = await response.json();
  if (
    !Array.isArray(data) ||
    data.length === 0 ||
    !data.every((word): word is string => typeof word === "string")
  ) {
    throw new Error(`Invalid word data for bucket ${bucket}`);
  }

  return data[Math.floor(Math.random() * data.length)];
}

export default getRandomWord;
