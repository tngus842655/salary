// 자랑하기: 지금 상태를 그림 한 장으로 그려서 보낸다. 월급과 금액은 그림에 넣지 않는다.
const CARD = 1080;
const SITE = "https://tngus842655.github.io/salary/";
const color = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

function hoursAndMinutes(ms) {
  const total = Math.ceil(ms / 60_000);
  const hours = Math.floor(total / 60), minutes = total % 60;
  return [hours && `${hours}시간`, (minutes || !hours) && `${minutes}분`].filter(Boolean).join(" ");
}

function boast(pay) {
  const percent = Math.floor(pay.progress * 100);
  switch (pay.state) {
    case "before": return { shout: "출근하기 싫다", label: "오늘 번 만큼", percent: 0, status: `출근까지 ${hoursAndMinutes(pay.untilStart)}` };
    case "work": return {
      shout: percent < 50 ? "아직 멀었다" : percent < 90 ? "반은 넘겼다" : "곧 퇴근이다!",
      label: "오늘 번 만큼", percent, status: `퇴근까지 ${hoursAndMinutes(pay.untilEnd)}`,
    };
    case "done": return { shout: "퇴근했다!", label: "오늘 번 만큼", percent: 100, status: "수고하셨습니다" };
    default: return { shout: "오늘은 쉰다!", label: `${pay.monthNumber}월에 번 만큼`, percent: Math.floor((pay.month / settings.salary) * 100 + 1e-6), status: pay.holiday ?? "푹 쉬세요" };
  }
}

async function drawCard(pay, words) {
  const scenery = new Image();
  scenery.src = "images/seoul.webp";
  const letters = [words.shout, words.label, words.status, "실시간 월급 카운터 출근 전 근무 중 퇴근 쉬는 날 %", "나는 지금 몇 %일까?", SITE].join("");
  await Promise.all([scenery.decode(), document.fonts.load('60px "Do Hyeon"', letters).catch(() => {})]); // 글꼴을 못 받으면 기본 글꼴로 그린다.

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = CARD;
  const pen = canvas.getContext("2d");
  const box = (x, y, width, height, radius, fill) => { pen.fillStyle = fill; pen.beginPath(); pen.roundRect(x, y, width, height, radius); pen.fill(); };
  const write = (text, x, y, size, fill, align = "left") => {
    pen.font = `${size}px ${color("sign")}`;
    pen.textAlign = align;
    pen.fillStyle = fill;
    pen.fillText(text, x, y);
  };

  // 창밖 풍경
  const horizon = 660;
  const sky = pen.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#5fa3ee");
  sky.addColorStop(0.7, "#8fcdf8");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, CARD, horizon);
  const wide = 1700, tall = (wide * scenery.naturalHeight) / scenery.naturalWidth;
  pen.drawImage(scenery, 0, horizon - tall, wide, tall);
  pen.fillStyle = color("taxi");
  pen.fillRect(0, horizon, CARD, CARD - horizon);
  pen.fillStyle = color("ink");
  pen.fillRect(0, horizon, CARD, 18);
  if (pay.state === "done") drawSparks(pen);

  pen.shadowColor = "#68abf0";
  pen.shadowBlur = 24;
  for (let i = 0; i < 3; i++) { // 풍경 위에서도 글자가 또렷하도록 하늘색을 겹쳐 두른다.
    write("실시간 월급 카운터", 60, 98, 50, color("ink"));
    write(words.shout, 54, 236, 144, color("ink"));
  }
  pen.shadowColor = "transparent";

  // 미터기
  const left = 92, right = CARD - 92;
  box(56, 312, CARD - 112, 606, 34, color("taxi-dark"));
  box(44, 292, CARD - 88, 606, 34, color("case"));
  const lamps = [["before", "출근 전"], ["work", "근무 중"], ["done", "퇴근"], ["off", "쉬는 날"]];
  const lamp = (right - left - 3 * 14) / 4;
  lamps.forEach(([state, name], i) => {
    const on = state === pay.state, x = left + i * (lamp + 14);
    box(x, 330, lamp, 72, 12, on ? color("go") : "#26211b");
    write(name, x + lamp / 2, 382, 42, on ? "#0d2415" : "#8d8375", "center");
  });
  write(words.label, left, 474, 48, color("case-text"));
  write("%", right, 677, 96, color("case-text"), "right");

  // 숫자
  const digits = String(words.percent).padStart(3);
  pen.save();
  pen.translate(right - 104 - 3 * DIGIT * 2.35, 446);
  pen.scale(2.35, 2.35);
  pen.transform(1, 0, Math.tan((-4 * Math.PI) / 180), 1, 0, 0);
  for (const digit of digits) {
    SEGMENTS.forEach((shape, n) => { pen.fillStyle = digit !== " " && LIT[digit].includes(n) ? color("led") : color("led-off"); pen.fill(new Path2D(shape)); });
    pen.translate(DIGIT, 0);
  }
  pen.restore();

  // 말과 점선 길
  const horseDot = 8, road = 812;
  const poses = $("horse").children;
  const pose = poses[pay.state === "off" ? poses.length - 1 : pay.state === "work" ? 1 : 0];
  pen.save();
  pen.translate(left + pay.progress * (right - left - 22 * horseDot), road - 14 * horseDot - 6);
  pen.scale(horseDot, horseDot);
  pen.fillStyle = color("go");
  for (const path of pose.matches("path") ? [pose] : pose.children) pen.fill(new Path2D(path.getAttribute("d")));
  pen.restore();
  for (let x = left; x < right; x += 16) box(x, road, 8, 8, 4, (x - left) / (right - left) < pay.progress ? color("go") : color("go-off"));
  write("출근", left, 870, 44, color("case-text"));
  write(words.status, CARD / 2, 870, 48, "#fff", "center");
  write("퇴근", right, 870, 44, color("case-text"), "right");

  write("나는 지금 몇 %일까?", CARD / 2, 984, 60, color("ink"), "center");
  write(SITE.replace("https://", "").replace(/\/$/, ""), CARD / 2, 1042, 44, color("ink"), "center");
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("그림 없음"))), "image/png"));
}

function drawSparks(pen) {
  [[720, 136, 108], [930, 104, 92], [984, 232, 58], [850, 236, 46]].forEach(([x, y, reach], i) => {
    for (let n = 0; n < 36; n++) {
      const inner = n >= 24, angle = ((n / (inner ? 12 : 24)) * Math.PI * 2);
      pen.fillStyle = SPARK_COLORS[(i + inner) % SPARK_COLORS.length];
      for (let step = 0; step < 3; step++) {
        const far = reach * (inner ? 0.45 : 1) * (1 - step * 0.16), size = 9 - step * 2;
        pen.fillRect(x + Math.cos(angle) * far - size / 2, y + Math.sin(angle) * far - size / 2, size, size);
      }
    }
  });
}

/* ---------- 미리보기 창 ---------- */
let card = null; // 지금 미리보기에 띄운 그림 파일
let drawing = false;

const say = (text) => setText("share-note", text);
const canSend = (data) => handheld && navigator.canShare?.(data);

async function send(data) {
  try { await navigator.share(data); } catch (problem) { if (problem.name !== "AbortError") say("보내지 못했습니다. 다시 눌러 주세요."); }
}

function saveCard() {
  const link = document.createElement("a");
  link.href = $("share-image").src;
  link.download = card.name;
  link.click();
  say("그림을 저장했습니다.");
}

$("share-open").addEventListener("click", async () => {
  if (drawing) return;
  drawing = true;
  const pay = snapshot();
  const words = boast(pay);
  URL.revokeObjectURL($("share-image").src);
  card = null;
  try {
    card = new File([await drawCard(pay, words)], "월급카운터.png", { type: "image/png" });
    $("share-image").src = URL.createObjectURL(card);
    $("share-image").alt = `${words.shout} ${words.label} ${words.percent}%, ${words.status}`;
  } catch { /* 그림을 못 그리면 주소만 보낼 수 있게 연다. */ }
  $("share-image").hidden = $("share-picture").hidden = !card;
  $("share-picture").textContent = canSend({ files: [card] }) ? "그림 보내기" : window.ClipboardItem ? "그림 복사" : "그림 저장";
  $("share-link").textContent = canSend({ url: SITE }) ? "주소 보내기" : "주소 복사";
  say(card ? "월급과 금액은 그림에 나오지 않습니다." : "그림을 만들지 못했습니다. 주소는 보낼 수 있습니다.");
  $("share").showModal();
  drawing = false;
});

$("share-picture").addEventListener("click", async () => {
  if (canSend({ files: [card] })) return send({ files: [card] });
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": card })]);
    say("그림을 복사했습니다. 대화창에 붙여 넣으세요.");
  } catch { saveCard(); }
});

$("share-link").addEventListener("click", async () => {
  if (canSend({ url: SITE })) return send({ url: SITE });
  try {
    await navigator.clipboard.writeText(SITE);
    say("주소를 복사했습니다. 대화창에 붙여 넣으세요.");
  } catch { say(SITE); }
});

$("share-close").addEventListener("click", () => $("share").close());
$("share").addEventListener("click", (event) => { if (event.target === $("share")) $("share").close(); }); // 창 바깥을 누르면 닫는다.
