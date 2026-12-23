// 월급 계산. 화면과 떼어 두어, 시각만 바꿔 넣으면 결과를 확인할 수 있다.
// 설정값: salary(원), start와 end(자정부터 센 분), days(일하는 요일, 일요일이 0), holidays(쉬는 공휴일. { "2026-12-25": "크리스마스" })
window.PAY = (() => {
  const keyOf = (day) => [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, "0")).join("-");

  // 그날 시작하는 근무. 퇴근 시각이 출근 시각보다 이르면 다음 날 퇴근하는 야간 근무로 본다.
  function shiftOn(year, month, date, { start, end, days, holidays = {} }) {
    const day = new Date(year, month, date);
    if (!days.includes(day.getDay()) || holidays[keyOf(day)]) return null;
    const nextDay = end <= start ? 1 : 0;
    return { day, start: new Date(year, month, date, 0, start), end: new Date(year, month, date + nextDay, 0, end) };
  }

  function shiftsInMonth(day, settings) {
    const year = day.getFullYear();
    const month = day.getMonth();
    const lastDate = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: lastDate }, (_, i) => shiftOn(year, month, i + 1, settings)).filter(Boolean);
  }

  const progressOf = (shift, now) => Math.min(1, Math.max(0, (now - shift.start) / (shift.end - shift.start)));

  // state: before(출근 전), work(근무 중), done(퇴근), off(쉬는 날)
  function snapshot(settings, now) {
    const [year, month, date] = [now.getFullYear(), now.getMonth(), now.getDate()];
    const today = shiftOn(year, month, date, settings);
    const recent = [today, shiftOn(year, month, date - 1, settings)].filter(Boolean);
    const endedToday = (shift) => shift.end <= now && new Date(shift.end - 1).toDateString() === now.toDateString();

    const working = recent.find((shift) => shift.start <= now && now < shift.end);
    const finished = recent.find(endedToday);
    const shift = working ?? finished ?? today;
    const state = working ? "work" : finished ? "done" : today ? "before" : "off";

    // 월말 밤에 시작한 근무는 자정이 지나도 시작한 달의 월급으로 센다.
    const monthDay = shift?.day ?? now;
    const shifts = shiftsInMonth(monthDay, settings);
    const daily = settings.salary / shifts.length;
    const seconds = (shifts[0].end - shifts[0].start) / 1000;
    const progress = shift ? progressOf(shift, now) : 0;

    return {
      state,
      holiday: state === "off" ? settings.holidays?.[keyOf(now)] : undefined,
      progress,
      daily,
      today: daily * progress,
      month: daily * shifts.reduce((sum, each) => sum + progressOf(each, now), 0),
      monthNumber: monthDay.getMonth() + 1,
      workdays: shifts.length,
      perSecond: daily / seconds,
      perHour: (daily / seconds) * 3600,
      untilStart: state === "before" ? shift.start - now : 0,
      untilEnd: state === "work" ? shift.end - now : 0,
    };
  }

  return { snapshot };
})();
