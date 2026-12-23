// 공휴일 목록(holidays.js)을 새로 받아 온다. 실행: node .github/update-holidays.mjs
import { readFile, writeFile } from "node:fs/promises";

const FILE = new URL("../holidays.js", import.meta.url);
const KEEP_ALIVE_DAYS = 28; // 60일 동안 변화가 없으면 깃허브가 자동 실행을 끄므로, 바뀐 게 없어도 가끔 확인한 날을 남긴다.

async function download(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${url} 응답 ${response.status}`);
  return response.text();
}

// 우주항공청 월력요항으로 만든 목록: { "2026": { "2026-01-01": ["1월 1일"], ... } }
async function fromAlmanac() {
  const years = JSON.parse(await download("https://holidays.hyunbin.page/basic.json"));
  return Object.values(years).flatMap((days) => Object.entries(days).map(([date, names]) => [date, names[0]]));
}

// 구글 달력에는 쉬지 않는 기념일도 섞여 있어, 설명이 "공휴일"인 것만 고른다.
async function fromGoogle() {
  const calendar = await download("https://calendar.google.com/calendar/ical/ko.south_korea%23holiday%40group.v.calendar.google.com/public/basic.ics");
  return calendar.replace(/\r?\n[ \t]/g, "").split("BEGIN:VEVENT").slice(1)
    .filter((event) => /^DESCRIPTION:공휴일/m.test(event))
    .map((event) => [event.match(/^DTSTART;VALUE=DATE:(\d{4})(\d\d)(\d\d)/m).slice(1).join("-"), event.match(/^SUMMARY:(.*)$/m)[1].trim()]);
}

const SHORT = { "1월 1일": "새해 첫날", "기독탄신일": "크리스마스" };
const shorten = (name) => SHORT[name] ?? name.replace(/^쉬는 날 .*/, "대체공휴일").replace(/\(.*\)$/, ""); // "대체공휴일(설날)"은 "대체공휴일"로

const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
const thisYear = Number(today.slice(0, 4));

const sources = [];
for (const read of [fromAlmanac, fromGoogle]) {
  try { sources.push(await read()); } catch (error) { console.warn(`${read.name}: ${error.message}`); }
}

const holidays = {};
for (const year of [thisYear - 1, thisYear, thisYear + 1]) {
  const days = sources.map((list) => list.filter(([date]) => date.startsWith(`${year}-`))).find((list) => list.length >= 10);
  for (const [date, name] of days ?? []) holidays[date] = shorten(name);
  console.log(`${year}년: ${days?.length ?? 0}일`);
  // 올해 목록이 없으면 파일을 건드리지 않고 멈춘다. 사이트는 지난번 목록을 그대로 쓴다.
  if (!days && year === thisYear) throw new Error("올해 공휴일을 어디에서도 받지 못했습니다.");
}

const listOf = (days) => `window.HOLIDAYS = ${JSON.stringify(days, Object.keys(days).sort(), 2)};\n`;
const old = await readFile(FILE, "utf8").catch(() => "");
const checked = old.match(/확인한 날: (\S+)/)?.[1];
if (old.endsWith(listOf(holidays)) && (new Date(today) - new Date(checked)) / 864e5 < KEEP_ALIVE_DAYS) {
  console.log("바뀐 내용이 없습니다.");
} else {
  await writeFile(FILE, `// 공휴일 목록. 깃허브가 매주 자동으로 갱신하므로 직접 고치지 않는다.\n// 확인한 날: ${today}\n${listOf(holidays)}`);
  console.log("holidays.js를 저장했습니다.");
}
