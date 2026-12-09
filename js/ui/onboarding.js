// First run: welcome -> install guide -> (Android) offline voice -> level test -> result.
import { mascot } from './bear.js';
import { esc } from './sheet.js';
import { createTest, answerTest } from '../core/leveltest.js';
import { shuffle } from '../core/choices.js';
import { fit } from './fit.js';

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function render(root, ctx, params = {}) {
  let tests = null;
  let t = createTest();

  const page = (mood, talk, body, actions) => {
    root.innerHTML = `${mascot(mood, talk)}<section class="card stack">${body}</section><div class="grow"></div>${actions}`;
  };

  function welcome() {
    page('happy', '안녕하세요! 저는 살구 곰이에요. 🍯',
      `<h1>살구 곰 영단어</h1>
       <p>하루에 조금씩, 영어 단어 1만 개를 함께 외워요.</p>
       <p class="muted small">예문 속 빈칸을 채우면서 배우고, 잊어버릴 때쯤 다시 복습해요.</p>`,
      '<button class="btn primary block" data-next>시작하기</button>');
    root.querySelector('[data-next]').onclick = installed() ? voice : install;
  }

  function install() {
    const how = isIOS
      ? '<ol class="stack" style="margin:0;padding-left:1.25rem"><li>Safari 아래쪽의 <b>공유 버튼</b> (네모에 위쪽 화살표)을 눌러요.</li><li><b>홈 화면에 추가</b>를 눌러요.</li><li>홈 화면의 살구 곰 아이콘으로 열어요.</li></ol><p class="notice small">아이폰은 홈 화면에 추가해야 학습 기록이 안전하게 보관돼요. Safari에서 7일 동안 안 열면 기록이 지워질 수 있어요.</p>'
      : isAndroid
        ? '<ol class="stack" style="margin:0;padding-left:1.25rem"><li>Chrome 오른쪽 위의 <b>메뉴 (⋮)</b>를 눌러요.</li><li><b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 눌러요.</li><li>홈 화면의 살구 곰 아이콘으로 열어요.</li></ol>'
        : '<p>휴대폰 브라우저에서 이 주소를 열고 <b>홈 화면에 추가</b>하면 앱처럼 쓸 수 있어요.</p>';
    page('idle', '먼저 홈 화면에 저를 데려가 주세요!',
      `<h1>홈 화면에 설치하기</h1>${how}<p class="muted small">설치하면 인터넷이 없어도 공부할 수 있어요.</p>`,
      '<button class="btn primary block" data-next>다음</button>');
    root.querySelector('[data-next]').onclick = voice;
  }

  function voice(force = false) {
    if (!isAndroid && force !== true) return testIntro();
    page('idle', '발음 듣기 준비도 해 볼까요?',
      `<h1>오프라인 발음 듣기</h1>
       <p>인터넷 없이도 발음을 들으려면 영어 음성 데이터를 받아 두세요.</p>
       <ol class="stack" style="margin:0;padding-left:1.25rem"><li>휴대폰 <b>설정</b> → <b>텍스트 음성 변환</b> (또는 TTS) 메뉴로 가요.</li><li><b>음성 데이터 설치</b>에서 <b>영어 (미국)</b>를 받아요.</li></ol>
       <p class="muted small">음성이 안 나와도 다른 공부는 모두 할 수 있어요.</p>`,
      '<button class="btn primary block" data-next>다음</button>');
    root.querySelector('[data-next]').onclick = testIntro;
  }

  function testIntro() {
    page('happy', '지금 실력에 맞는 단계를 찾아 볼게요!',
      `<h1>레벨 테스트</h1>
       <p>단어의 뜻을 골라 주세요. 5분 정도 걸려요.</p>
       <p class="muted small">모르는 단어는 <b>모르겠어요</b>를 눌러 주세요. 그래야 딱 맞는 단계를 찾을 수 있어요.</p>`,
      '<button class="btn primary block" data-next>테스트 시작</button><button class="btn block" data-skip>건너뛰고 1단계부터</button>');
    root.querySelector('[data-next]').onclick = async () => {
      tests ??= await (await fetch('data/leveltest.json')).json();
      question();
    };
    root.querySelector('[data-skip]').onclick = () => finish(1);
  }

  function question() {
    const item = tests.find((x) => x.level === t.level).items[t.index];
    const opts = shuffle(item.options);
    const asked = (t.level - 1) * 5 + t.index + 1;
    root.innerHTML = `
      <div class="bar"><div class="progress"><i style="width:${Math.min(100, asked * 2)}%"></i></div><span>${t.level}단계</span></div>
      ${mascot('idle', '아는 만큼만 골라요!')}
      <section class="card stack center"><p class="muted small">이 단어의 뜻은?</p><p class="word-title fit">${esc(item.word)}</p></section>
      <div class="choices one-col">${opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>
      <button class="btn block" data-dunno>모르겠어요</button>`;
    fit(root);
    root.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => step(opts[b.dataset.i] === item.meaning)));
    root.querySelector('[data-dunno]').onclick = () => step(false);
  }

  function step(correct) {
    t = answerTest(t, correct);
    if (t.done) return result();
    question();
  }

  function result() {
    const name = ctx.levels.find((l) => l.level === t.result)?.name ?? '';
    const ready = ctx.manifest.wordLevels.includes(t.result);
    page('proud', '테스트 끝! 수고했어요! 🎉',
      `<h1>${t.result}단계 · ${esc(name)}</h1>
       <p>${t.result}단계부터 시작하면 딱 좋아요.</p>
       ${ready ? '' : '<p class="notice small">이 단계의 단어는 곧 추가돼요. 결과 단계를 알려 주시면 그 단계 단어부터 만들어 드릴게요.</p>'}
       <p class="muted small">시작 단계는 설정에서 언제든 바꿀 수 있어요.</p>`,
      '<button class="btn primary block" data-next>이 단계로 시작하기</button>');
    root.querySelector('[data-next]').onclick = () => finish(t.result);
  }

  async function finish(level) {
    await ctx.commit({ ...ctx.state, onboarded: true, settings: { ...ctx.state.settings, startLevel: level } });
    await ctx.refreshDay();
    ctx.go('home');
  }

  if (params.step === 'install') install();
  else if (params.step === 'test') testIntro();
  else if (params.step === 'voice') voice(true);
  else if (params.step === 'question') fetch('data/leveltest.json').then((r) => r.json()).then((x) => { tests = x; question(); });
  else if (params.step === 'result') { t = { ...t, done: true, result: 3 }; result(); }
  else welcome();
}
