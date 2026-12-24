// Contest identities, not results or prize estimates.
// 2009–2025 historical catalog: somatematica.com.br/megaVirada.php
// 2026 schedule: caixa.gov.br/Downloads/caixa-loterias/Cronograma_12_dezembro_2026.pdf
export const viradaEditions = [
  { year: 2026, contest: 3100, date: "2027-01-01" },
  { year: 2025, contest: 2955, date: "2026-01-01" },
  ...[
    [2024, 2810], [2023, 2670], [2022, 2550], [2021, 2440],
    [2020, 2330], [2019, 2220], [2018, 2110], [2017, 2000],
    [2016, 1890], [2015, 1775], [2014, 1665], [2013, 1560],
    [2012, 1455], [2011, 1350], [2010, 1245], [2009, 1140],
  ].map(([year, contest]) => ({ year, contest, date: year + "-12-31" })),
];

export const isViradaContest = (contest: number) =>
  viradaEditions.some((edition) => edition.contest === contest);

export const viradaEdition = (contest: number) =>
  viradaEditions.find((edition) => edition.contest === contest);

export const todayInBrazil = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

export const viradaResultCandidates = (today = todayInBrazil()) =>
  viradaEditions.filter((edition) => edition.date <= today);

export const nextVirada = (latestContest = 0, today = todayInBrazil()) =>
  [...viradaEditions].reverse().find((edition) =>
    edition.contest > latestContest && edition.date >= today,
  );

export function previousRegularContest(contest: number) {
  let previous = contest - 1;
  while (isViradaContest(previous)) previous--;
  return previous;
}
