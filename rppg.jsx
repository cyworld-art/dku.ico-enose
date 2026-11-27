import React, { useMemo, useState } from 'react';
import { runPipeline } from './rppg-dsp.js';

// ───────────────────────── 공통 링크 ─────────────────────────
export const LINKS = {
  apk: 'https://github.com/cyworld-art/dku.ico/releases/latest',
  source: 'https://github.com/cyworld-art/dku.ico/tree/rppg',
  matlabSrc: 'https://github.com/cyworld-art/dku.ico/tree/rppg/matlab',
  matlabZip: '/downloads/rppg_matlab.zip',
  sampleZip: '/downloads/rppg_sample_session.zip',
};

export const RPPG_STAGES = [
  '강의 1 · PPG 센서의 광학 원리',
  '강의 2 · 카메라 = 광검출기 배열',
  '강의 3 · 신호처리 체인',
  '강의 4 · HRV·스트레스 지표',
  '강의 5 · 기준센서 비교·검증',
  '가상 실험 · rPPG 시뮬레이터',
  '실습 가이드 (Lab 0–6)',
  '다운로드 · 자료',
];

// ───────────────────────── 작은 UI 조각 ─────────────────────────
const Eq = ({ children }) => <div className="rp-eq">{children}</div>;
const Note = ({ title = '교수 노트', children }) => (
  <div className="rp-note"><b>🎓 {title}</b><div>{children}</div></div>
);
const Goals = ({ items }) => (
  <section className="panel"><h2>학습 목표</h2><ol className="rp-list">{items.map(x => <li key={x}>{x}</li>)}</ol></section>
);
const Ask = ({ items }) => (
  <section className="panel"><h2>토의 질문</h2><ol className="rp-list">{items.map(x => <li key={x}>{x}</li>)}</ol></section>
);
const Fig = ({ src, alt, caption }) => (
  <figure className="rp-fig"><img src={src} alt={alt} loading="lazy" /><figcaption>{caption}</figcaption></figure>
);
const Code = ({ children }) => <pre className="rp-code">{children}</pre>;
const Flow = ({ steps }) => (
  <div className="rp-flow">{steps.map((s, i) => <React.Fragment key={s}><span>{s}</span>{i < steps.length - 1 ? <i>→</i> : null}</React.Fragment>)}</div>
);

/** 의존성 없는 SVG 선 그래프 */
function SvgChart({ series, height = 200, xLabel = '', yLabel = '', marks = [], yZero = false }) {
  const W = 760, H = height, padL = 52, padR = 12, padT = 26, padB = 30;
  const xs = series.flatMap(s => s.data.map(p => p[0]));
  const ys = series.flatMap(s => s.data.map(p => p[1])).filter(Number.isFinite);
  if (!xs.length || !ys.length) return null;
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (yZero) y0 = Math.min(0, y0);
  if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
  const pad = (y1 - y0) * 0.06; y0 -= pad; y1 += pad;
  const px = x => padL + (x - x0) / (x1 - x0 || 1) * (W - padL - padR);
  const py = y => padT + (1 - (y - y0) / (y1 - y0)) * (H - padT - padB);
  const ticks = [0, 0.5, 1].map(k => y0 + (y1 - y0) * k);
  const xt = [0, 0.25, 0.5, 0.75, 1].map(k => x0 + (x1 - x0) * k);
  const fmt = v => Math.abs(v) < 1e-9 ? '0' : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 1 ? v.toFixed(1) : v.toFixed(3);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="rp-svg" role="img">
      {ticks.map(v => <g key={v}><line x1={padL} x2={W - padR} y1={py(v)} y2={py(v)} stroke="#e7edf2" /><text x={padL - 6} y={py(v) + 4} textAnchor="end" className="rp-tick">{fmt(v)}</text></g>)}
      {xt.map(v => <text key={v} x={px(v)} y={H - 12} textAnchor="middle" className="rp-tick">{fmt(v)}</text>)}
      <text x={W - padR} y={H - 1} textAnchor="end" className="rp-axis">{xLabel}</text>
      <text x={4} y={12} className="rp-axis">{yLabel}</text>
      {marks.map(m => <g key={m.label}><line x1={px(m.x)} x2={px(m.x)} y1={padT} y2={H - padB} stroke={m.color || '#dc6073'} strokeDasharray="5 4" /><text x={px(m.x) + 4} y={H - padB - 6} className="rp-mark" fill={m.color || '#dc6073'}>{m.label}</text></g>)}
      {series.map(s => (
        <polyline key={s.name} fill="none" stroke={s.color} strokeWidth={s.width || 1.8}
          points={s.data.filter(p => Number.isFinite(p[1])).map(p => `${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join(' ')} />
      ))}
      <g>{series.map((s, i) => <g key={s.name} transform={`translate(${W - padR - (series.length - i) * 130},4)`}><rect width="14" height="4" y="4" fill={s.color} /><text x="20" y="10" className="rp-tick">{s.name}</text></g>)}</g>
    </svg>
  );
}

// ───────────────────────── 강의 1 ─────────────────────────
function Lecture1() {
  return <>
    <Goals items={[
      '광용적맥파(PPG)가 생기는 생리·광학적 원리를 Beer–Lambert 법칙으로 설명한다.',
      '접촉식 PPG(워치)와 원격 PPG(카메라)를 센서 구성요소(광원–매질–검출기) 관점에서 비교한다.',
      '피부 반사를 이색성 반사 모델로 분해하고, 이것이 POS 알고리즘 설계로 이어지는 이유를 이해한다.',
    ]} />
    <section className="panel">
      <h2>🎬 애니메이션: PPG의 광학 원리 (약 1분)</h2>
      <video className="rp-video" controls preload="metadata" poster="/media/ppg_optics_poster.jpg" src="/media/ppg_optics.mp4" />
      <p className="muted">① 심장 박동 → 혈관 맥동 · ② 광원 → 조직 산란·흡수 → 검출기, Beer–Lambert와 AC/DC · ③ 파장별 침투 깊이 · ④ 카메라 rPPG와 RGB 채널별 맥동 진폭 · ⑤ 정리. 수업 도입부에 재생하고, 각 장면에서 멈춰 아래 본문으로 연결하세요. 애니메이션의 색 변화·진폭은 이해를 돕기 위해 과장했습니다.</p>
    </section>
    <section className="panel">
      <h2>1. 센서로서의 PPG: 무엇을 측정하는가</h2>
      <p>심장이 수축할 때마다 동맥혈 부피가 맥동하고, 피부 아래 혈액이 빛을 흡수하는 양도 함께 변합니다. PPG 센서는 이 <b>광 흡수의 시간 변화</b>를 측정하는 <b>광학식 체적 센서</b>입니다. 측정량(measurand)은 심박 자체가 아니라 <b>조직 내 혈액량 변화에 따른 광 강도 변화</b>이고, 심박은 그 신호의 주기에서 추정합니다.</p>
      <Flow steps={['심장 박출', '동맥 혈액량 맥동', '광 흡수 변화', '반사광 세기 변화', '검출기 전기신호', '심박·HRV 추정']} />
      <Eq>I(t) = I₀ · exp(−ε(λ) · c · d(t))   →   ΔI/I ≈ −ε(λ) · c · Δd(t)</Eq>
      <p className="muted">I₀: 입사광, ε(λ): 파장별 몰흡광계수(헤모글로빈), c: 농도, d(t): 광경로 길이(혈액량에 비례해 맥동). 맥동하는 작은 성분이 AC, 정지 조직·정맥혈에 의한 큰 성분이 DC이며, PPG 진폭은 흔히 AC/DC 비율(관류지수)로 표현합니다.</p>
      <Fig src="/media/l1_skin_lightpath_3d.png" alt="피부 단면 3D 그림과 녹색·적색 광경로" caption="그림 1-1. 반사형 PPG의 바나나 모양 광경로. 녹색광은 얕은 모세혈관층, 적색광은 깊은 소동맥층을 지나며, 혈관 단면이 박동마다 커졌다 작아집니다. (교육용 개념도, 축척 아님)" />
    </section>
    <section className="panel">
      <h2>2. 파장 선택: 왜 녹색인가</h2>
      <p>(산화)헤모글로빈은 녹색–황색 대역(약 540–580 nm)에서 흡수가 크고, 녹색광은 피부 표층의 모세혈관층까지만 침투해 맥동 신호가 뚜렷합니다. Verkruysse 등(2008)은 주변광과 일반 디지털카메라로 1 m 이상 떨어진 곳에서 맥파를 측정했고, <b>녹색 채널의 신호가 가장 강했지만 적색·청색 채널에도 맥파 정보가 있음</b>을 보고했습니다. 이 "채널마다 다른 맥동 진폭"이 다채널 알고리즘(POS)의 출발점입니다.</p>
      <table><thead><tr><th>항목</th><th>접촉식 PPG (스마트워치)</th><th>원격 PPG (스마트폰 카메라)</th></tr></thead><tbody>
        <tr><td>광원</td><td>전용 녹색/적색/적외 LED, 일정 세기</td><td>주변광(실내등·자연광) — 세기·스펙트럼 제어 불가</td></tr>
        <tr><td>검출기</td><td>포토다이오드 1–수 개, 고감도</td><td>CMOS 이미지센서 수백만 화소(RGB 베이어 필터)</td></tr>
        <tr><td>광 결합</td><td>피부 밀착 → 외란광 차단</td><td>공기 중 30–100 cm → 외란광·정반사 포함</td></tr>
        <tr><td>샘플링</td><td>25–100 Hz 이상, 일정</td><td>약 30 fps, 프레임 간격 지터 있음</td></tr>
        <tr><td>주요 잡음</td><td>손목 움직임, 접촉압 변화</td><td>머리 움직임, 조명 변화, 자동노출, 압축</td></tr>
        <tr><td>장점</td><td>신호대잡음비 높음, 연속 측정</td><td>비접촉, 추가 장비 없음, 다지점(얼굴 영역) 동시 측정</td></tr>
      </tbody></table>
    </section>
    <section className="panel">
      <h2>3. 피부 반사의 이색성 반사 모델 (Dichromatic Reflection Model)</h2>
      <p>카메라 화소 k의 RGB 값은 조명 세기, 정반사(피부 표면 번들거림), 확산반사(피부 내부에서 산란된 빛)의 합으로 모델링할 수 있습니다(Wang 등, 2017).</p>
      <Eq>C_k(t) = I(t) · ( v_s(t) + v_d(t) ) + v_n(t)<br />v_d(t) = u_d · d₀ + u_p · p(t)     (p(t): 맥파,  u_p: 맥파의 색 방향)</Eq>
      <div className="grid3">
        <div className="tile"><b>I(t)</b><h3>조명 세기</h3><p>움직임·거리·조명 변화. 모든 채널에 <b>곱해지는 공통 성분</b> → 시간 정규화로 상쇄.</p></div>
        <div className="tile"><b>v_s(t)</b><h3>정반사</h3><p>광원 색을 띤 번들거림. 움직임에 따라 변하며 맥파와 같은 대역에 들어올 수 있음.</p></div>
        <div className="tile"><b>u_p·p(t)</b><h3>맥파 성분</h3><p>혈액 흡수 스펙트럼을 따르는 고유한 색 방향. 우리가 추출하려는 신호.</p></div>
      </div>
      <Note>칠판 활동: R–G–B 3차원 공간에 피부색 벡터를 그리고, ① 밝기 변화는 피부색 방향으로 늘었다 줄었다, ② 정반사는 백색 방향, ③ 맥파는 미세한 다른 방향임을 보여 주세요. "피부색에 수직인 평면으로 투영하면 ①이 사라진다"가 POS(Plane-Orthogonal-to-Skin)라는 이름의 뜻입니다. 강의 3과 가상 실험에서 직접 확인합니다.</Note>
    </section>
    <Ask items={[
      '같은 사람을 접촉식과 원격식으로 동시에 측정하면 AC/DC 비가 어느 쪽이 클 것이라고 예상하는가? 그 이유를 센서 구성요소로 설명하라.',
      '적외선(850 nm) 카메라를 쓰면 어떤 장단점이 있는가? (흡수, 침투 깊이, 주변광 의존성)',
      '피부색(멜라닌)이 진할수록 rPPG 신호는 어떻게 변하며, 공정성 관점에서 어떤 검증이 필요한가?',
    ]} />
  </>;
}

// ───────────────────────── 강의 2 ─────────────────────────
function Lecture2() {
  return <>
    <Goals items={[
      'CMOS 이미지센서를 "광검출기 배열 + ADC"로 보고 각 잡음원(산탄·판독·양자화)을 정량화한다.',
      'ROI 공간평균이 SNR을 √N배 향상시키는 원리를 이해하고, 앱의 ROI 설계를 수치로 검토한다.',
      '자동노출·화이트밸런스·조명 깜빡임·프레임 지터가 센서 전달함수를 어떻게 바꾸는지 설명한다.',
    ]} />
    <section className="panel">
      <h2>1. 이미지센서 계측 체인</h2>
      <Flow steps={['광자', '포토다이오드(양자효율 QE)', '전하 축적(노출시간)', '아날로그 게인', 'ADC 8–10 bit', 'ISP(디모자이크·AWB·감마)', 'YUV 420 출력']} />
      <Fig src="/media/l2_cmos_pixel_3d.png" alt="CMOS 이미지센서 화소 3D 구조" caption="그림 2-1. 화소 구조: 마이크로렌즈 → 베이어 컬러필터 → 배선층 → 포토다이오드. 2×2 단위에 G가 2개라 녹색 표본이 가장 많습니다. (개념도)" />
      <p>각 화소에는 베이어 필터(R/G/B 중 하나)가 있어 <b>분광 감도가 다른 3종의 광검출기</b>가 격자로 배열된 셈입니다. 앱은 ISP 이후의 YUV 420 영상을 받으므로 감마·노이즈 제거 같은 비선형 처리가 이미 들어가 있다는 점을 기억해야 합니다(센서 원시값이 아님).</p>
    </section>
    <section className="panel">
      <h2>2. 잡음원과 공간평균</h2>
      <Eq>σ²_pixel = σ²_shot + σ²_read + σ²_quant,    σ_shot = √N_e,    σ_quant = 1 LSB / √12 ≈ 0.29 LSB<br />ROI 평균:  σ_mean = σ_pixel / √N_pixel    (화소 잡음이 서로 독립일 때)</Eq>
      <table><thead><tr><th>예시 계산 (앱 기본 설정)</th><th>값</th></tr></thead><tbody>
        <tr><td>분석 해상도</td><td>640 × 480</td></tr>
        <tr><td>ROI 3곳(이마·양볼) 합계, 2화소 간격 표본</td><td>약 3,000–8,000 화소 (얼굴 크기에 따라)</td></tr>
        <tr><td>화소당 잡음(가정)</td><td>σ ≈ 2 LSB</td></tr>
        <tr><td>ROI 평균 잡음</td><td>2 / √5000 ≈ 0.03 LSB</td></tr>
        <tr><td>맥파 진폭(가정: 녹색 120 LSB × 0.3 %)</td><td>≈ 0.36 LSB</td></tr>
        <tr><td>결론</td><td>1 LSB보다 작은 신호도 공간평균으로 검출 가능 (잡음이 디더 역할)</td></tr>
      </tbody></table>
      <p className="muted">가정값은 교육용 추정입니다. 실습 Lab 2에서 실제 ROI 평균의 프레임 간 표준편차를 측정해 이 표를 검증합니다. 실제로는 압축·노이즈 제거 때문에 화소 잡음이 독립이 아니어서 √N 이득이 줄어듭니다.</p>
      <Note>앱(RppgAnalyzer.kt)은 YUV→RGB 변환이 선형(affine)이라는 점을 이용해, 화소마다 RGB로 바꾸지 않고 ROI의 평균 Y·U·V를 먼저 구한 뒤 한 번만 변환합니다. "평균의 변환 = 변환의 평균"이 성립하는 조건(선형성, 클리핑 없음)을 학생에게 묻기 좋은 대목입니다.</Note>
    </section>
    <section className="panel">
      <h2>3. 센서 전달함수를 바꾸는 요인들</h2>
      <div className="grid3">
        <div className="tile"><b>AE / AWB</b><h3>자동노출·화이트밸런스</h3><p>카메라가 밝기·색을 스스로 보정하면 이득이 시간에 따라 바뀌어 맥파처럼 보이는 계단·드리프트가 생깁니다. 앱은 측정 중 <b>AE·AWB 잠금</b>(Camera2 CONTROL_AE_LOCK/AWB_LOCK)을 겁니다.</p></div>
        <div className="tile"><b>Flicker</b><h3>조명 깜빡임</h3><p>60 Hz 전원 → 조명 120 Hz 깜빡임. 30 fps로 표본화하면 120/30 = 4로 거의 직류에 겹치지만, 주파수가 조금만 어긋나도 저주파 맥놀이로 접혀(aliasing) 심박 대역에 들어올 수 있습니다.</p></div>
        <div className="tile"><b>Jitter</b><h3>프레임 간격 지터</h3><p>실제 프레임 간격은 일정하지 않습니다. 앱은 센서 타임스탬프로 <b>30 Hz 선형 보간 재샘플링</b>해 균일 표본을 만든 뒤 처리합니다.</p></div>
      </div>
      <Eq>표본화 정리:  f_s = 30 Hz → 나이퀴스트 15 Hz ≫ 심박 대역 0.7–3.0 Hz (42–180 BPM)<br />시간 분해능:  Δt = 1/f_s ≈ 33 ms  → 박동 시각은 보간으로 표본 간격보다 정밀하게 추정</Eq>
    </section>
    <Ask items={[
      '노출시간을 늘리면 산탄잡음 관점의 SNR은 좋아지지만 어떤 부작용이 생기는가? (움직임 번짐, 포화, 프레임률)',
      'H.264 압축 영상으로 rPPG를 하면 왜 성능이 떨어지는가? 화소 잡음의 독립성 가정과 연결하라.',
      '조명 깜빡임이 맥파 대역으로 접히는 조건을 주파수 식으로 써 보라.',
    ]} />
  </>;
}

// ───────────────────────── 강의 3 ─────────────────────────
function Lecture3() {
  return <>
    <Goals items={[
      '앱의 rPPG 처리 블록을 순서대로 설명하고 각 블록이 제거하는 잡음을 말한다.',
      'POS 알고리즘의 수식을 이색성 반사 모델과 연결해 유도한다.',
      '창 길이–주파수 분해능–응답속도의 trade-off와 SNR 정의를 이해한다.',
    ]} />
    <section className="panel">
      <h2>1. 처리 체인 (앱 · MATLAB 공통)</h2>
      <Flow steps={['얼굴 검출(ML Kit)', 'ROI: 이마·양볼', '공간평균 RGB', '30 Hz 재샘플링', 'POS', '대역통과 0.7–3 Hz', 'Hann + DFT', '피크·포물선 보간', 'SNR 판정', '5개 중앙값']} />
      <table><thead><tr><th>블록</th><th>목적 (센서공학적 의미)</th><th>앱 파일 / MATLAB 함수</th></tr></thead><tbody>
        <tr><td>얼굴 검출 + EMA 평활</td><td>측정 영역 고정. 박스 흔들림이 곧 모션 잡음이므로 지수평활</td><td>RppgAnalyzer.kt</td></tr>
        <tr><td>ROI 공간평균</td><td>화소 잡음 √N 감소, 피부만 선택(눈·입·머리카락 제외)</td><td>RppgAnalyzer.kt</td></tr>
        <tr><td>재샘플링</td><td>불균일 표본 → 균일 표본 (DFT·필터 전제조건)</td><td>rppg_resample.m</td></tr>
        <tr><td>POS</td><td>밝기 변화 제거 + 정반사 억제</td><td>rppg_pos.m</td></tr>
        <tr><td>버터워스 대역통과</td><td>호흡·드리프트(저주파), 고주파 잡음 제거, 영위상</td><td>rppg_bandpass.m</td></tr>
        <tr><td>스펙트럼 피크</td><td>주기 추정, 0.01 Hz 격자 + 포물선 보간</td><td>rppg_spectral_peak.m</td></tr>
        <tr><td>SNR 판정 + 중앙값</td><td>신뢰 낮은 추정 배제, 이상값에 강한 표시값</td><td>rppg_hr_track.m</td></tr>
      </tbody></table>
    </section>
    <section className="panel">
      <h2>2. POS 알고리즘 (Wang 등, IEEE TBME 2017)</h2>
      <Eq>① 시간 정규화 (창 길이 1.6 s):  Cₙ(t) = C(t) / μ(C)       → I(t)·피부색 성분이 (1,1,1)로 정규화<br />② 피부색에 직교하는 평면으로 투영:  S = P · Cₙ,   P = [ 0  1  −1 ;  −2  1  1 ]<br />③ 알파 튜닝:  h = S₁ + (σ(S₁)/σ(S₂)) · S₂        → 정반사 성분 상쇄<br />④ 평균 제거 후 중첩 가산(overlap-add)으로 전체 맥파 H(t) 구성</Eq>
      <Fig src="/media/l3_pos_plane_3d.png" alt="RGB 정규화 공간에서 POS 투영 평면 3D 그림" caption="그림 3-1. 시간 정규화된 RGB 공간. 밝기 변화는 피부색 방향(1,1,1)이라 청록 평면에 투영하면 사라지고, 평면 안의 두 축 S₁·S₂에 맥파와 정반사가 다른 비율로 남습니다." />
      <p>P의 두 행은 모두 (1,1,1)과 직교합니다(0+1−1 = 0, −2+1+1 = 0). 그래서 정규화 후 모든 채널에 공통인 밝기 변화가 투영에서 사라집니다. 남은 두 신호 S₁, S₂에는 맥파와 정반사가 서로 다른 비율로 섞여 있어, 표준편차 비로 가중해 더하면 정반사가 상쇄됩니다.</p>
      <Note>가상 실험 탭에서 "움직임"을 1 % 이상으로 올리면 녹색 단일 채널은 움직임 주파수에 고정되고 POS는 실제 심박을 유지하는 것을 볼 수 있습니다. 반대로 움직임 0, 잡음만 있을 때는 녹색 단일 채널의 SNR이 더 높게 나옵니다. POS는 세 채널의 잡음을 합치기 때문입니다. "알고리즘에는 공짜 점심이 없다"를 보여 주기 좋은 대비입니다.</Note>
    </section>
    <section className="panel">
      <h2>3. 필터와 스펙트럼 추정</h2>
      <Eq>2차 버터워스 바이쿼드 (RBJ):  ω₀ = 2πf_c/f_s,   α = sin ω₀ / (2Q),   Q = 1/√2<br />영위상 필터링: 정방향 → 역방향 2회 적용 (위상 지연 0, 진폭 응답은 제곱)<br />주파수 분해능:  Δf = 1/T   (T = 10 s → 0.1 Hz = 6 BPM)  → 0.01 Hz 격자 DFT + 포물선 보간으로 보완<br />SNR (de Haan 2013):  10·log₁₀ [ Σ(|f−f₀| ≤ 0.1 Hz, |f−2f₀| ≤ 0.2 Hz) P(f) / Σ 나머지 P(f) ]</Eq>
      <Fig src="/media/l3_spectrogram_3d.png" alt="POS 맥파의 시간-주파수 3D 스펙트로그램" caption="그림 3-2. 합성 데이터(심박 70 → 90 → 78 BPM)의 POS 맥파 시간–주파수 지도. 10초 창을 1초씩 옮기며 계산했습니다. 능선이 실제 심박(빨간 선)을 따라가지만, 창 길이만큼 늦게 반응하는 것을 볼 수 있습니다." />
      <p>창이 길수록 분해능과 SNR은 좋아지지만 심박 변화에 늦게 반응합니다. 앱은 10초 창을 0.5초마다 갱신하고, SNR이 −3 dB보다 높은 추정치만 모아 최근 5개의 중앙값을 표시합니다.</p>
    </section>
    <Ask items={[
      '대역 0.7–3.0 Hz를 운동 중 측정(최대 200 BPM)에 쓰면 어떤 문제가 생기는가? 대역을 넓히면 무엇을 잃는가?',
      'SNR 정의에서 2고조파를 신호로 포함하는 이유는 무엇인가? 맥파 파형 모양과 연결하라.',
      '창 길이 5 s, 10 s, 20 s일 때의 Δf와 응답 지연을 계산하고 용도별로 적절한 값을 제안하라.',
    ]} />
  </>;
}

// ───────────────────────── 강의 4 ─────────────────────────
function Lecture4() {
  return <>
    <Goals items={[
      'RR 간격에서 SDNN·RMSSD·Baevsky 스트레스 지수를 계산한다.',
      '박동 시각 추정 오차(지터)가 HRV 지표를 얼마나 부풀리는지 오차 전파로 유도한다.',
      '신뢰도 판정(박동 검출률)이 왜 필요한지 계측 불확도 관점에서 설명한다.',
    ]} />
    <section className="panel">
      <h2>1. 박동 검출과 RR 정제 (앱 Hrv.kt / rppg_hrv.m)</h2>
      <Flow steps={['POS 맥파', '심박 ±0.6 Hz 협대역 필터', '상향 영교차(선형 보간)', '최소 간격 0.6×주기', 'RR 0.33–1.5 s', '중앙값 ±25 % 밖 제거']} />
      <p>협대역 맥파에서는 기울기가 가장 큰 <b>영교차 시점</b>이 피크보다 잡음에 덜 민감합니다(시각 오차 ≈ 진폭 잡음 / 기울기). 호흡성 변동(≤ 0.5 Hz 변조)은 ±0.6 Hz 대역 안에 남아 HRV 정보가 보존됩니다.</p>
    </section>
    <section className="panel">
      <h2>2. HRV 지표와 스트레스 지수</h2>
      <Eq>SDNN = std(RR)         RMSSD = √ mean( (RRᵢ₊₁ − RRᵢ)² )<br />Baevsky SI = AMo / (2 · Mo · MxDMn)     Mo: 최빈 RR(50 ms 빈),  AMo: 최빈 빈 비율 [%],  MxDMn: RR 범위<br />앱 점수 = clamp( (√SI − 5) / 15 × 100 , 0, 100 )     등급: √SI &lt; 7 낮음 · &lt; 12 보통 · &lt; 18 다소 높음 · 그 이상 높음</Eq>
      <p>교감신경 긴장(스트레스)이 높으면 RR 분포가 좁고 뾰족해져 AMo↑, MxDMn↓ → SI↑ 입니다. 앱은 rPPG 잡음에 강하도록 MxDMn을 최댓값−최솟값 대신 <b>5–95 백분위 범위</b>로 계산합니다. √SI 척도와 등급 경계는 교육용으로 설정한 값이며 임상 기준이 아닙니다.</p>
    </section>
    <section className="panel">
      <h2>3. 오차 전파: 지터가 HRV를 부풀린다</h2>
      <Eq>박동 시각 tᵢ에 독립 오차 eᵢ ~ N(0, σ²)  가정<br />RR 오차 = eᵢ₊₁ − eᵢ   → 분산 2σ²       ⇒   SDNN²_측정 ≈ SDNN²_참 + 2σ²<br />연속 차이 오차 = eᵢ₊₂ − 2eᵢ₊₁ + eᵢ → 분산 6σ²   ⇒   RMSSD²_측정 ≈ RMSSD²_참 + 6σ²</Eq>
      <p>예: σ = 15 ms이면 RMSSD에 √6 × 15 ≈ 37 ms가 제곱합으로 더해집니다. 참 RMSSD 40 ms → 측정 약 55 ms. 30 fps 카메라 HRV가 실제보다 크게 나오는 주된 이유이며, 앱의 결과 창에도 이 한계를 안내합니다. <b>Lab 6</b>에서 합성 데이터로 이 식을 직접 검증합니다.</p>
      <Note title="교수 노트 · 신뢰도 판정">앱은 기대 박동 수(측정 시간 × 심박/60) 대비 정상 RR 비율이 85 % 미만이면 스트레스 점수를 표시하지 않습니다. 이는 "계측값을 보고할지 말지"를 품질 지표로 결정하는 게이팅의 예입니다. 의료기기 소프트웨어의 신호 품질 지수(SQI) 개념과 연결해 설명하면 좋습니다.</Note>
    </section>
    <Ask items={[
      '측정 RMSSD와 SDNN을 함께 알면 지터 σ와 참 RMSSD를 동시에 추정할 수 있는가? 필요한 가정은?',
      '스트레스 지수를 1분 측정으로 판단하는 것의 한계는? (호흡, 자세, 카페인, 측정 직전 활동)',
      '사상체질 설문 결과를 스트레스 관리 팁과 연결한 앱 설계의 장단점과 과학적 근거 수준을 평가하라.',
    ]} />
  </>;
}

// ───────────────────────── 강의 5 ─────────────────────────
function Lecture5() {
  return <>
    <Goals items={[
      '기준센서(ECG, 접촉식 PPG 워치)의 특성과 한계를 알고 비교 실험을 설계한다.',
      '시간 정렬 후 MAE·RMSE·편향과 Bland–Altman 일치 한계를 계산하고 해석한다.',
      '측정 불확도 요인을 정리해 실험 조건표를 만든다.',
    ]} />
    <section className="panel">
      <h2>1. 무엇과 비교할 것인가</h2>
      <table><thead><tr><th>기준</th><th>원리</th><th>앱 연동</th><th>주의점</th></tr></thead><tbody>
        <tr><td>심전도(ECG, 가슴 스트랩)</td><td>R파 전기신호</td><td>BLE 심박(0x180D) — 실시간</td><td>가장 좋은 기준. RR까지 송신하는 기기도 있음</td></tr>
        <tr><td>스마트워치 PPG</td><td>손목 녹색 LED 반사형</td><td>BLE 브로드캐스트 또는 Health Connect</td><td>워치 값도 추정치. 내부 평균으로 반응이 늦음</td></tr>
        <tr><td>Health Connect</td><td>워치→폰 동기화 기록</td><td>10초 주기 조회</td><td>동기화 지연 → 30초 허용창으로 매칭</td></tr>
      </tbody></table>
      <Fig src="/media/l5_setup_3d.png" alt="rPPG 검증 실험 셋업 3D 그림" caption="그림 5-1. 실험 셋업: 고정된 폰 카메라(30–50 cm, AE/AWB 잠금), 균일한 조명, 기준센서(가슴 스트랩 또는 워치)를 동시에 기록합니다. (인체는 추상 도형)" />
      <p>소비자 심박 기기의 정확도 평가는 ANSI/CTA-2065(실험실 조건) 같은 표준이 정의·성능 기준을 제시합니다. 수업에서는 표준의 세부 기준값을 그대로 쓰기보다 아래 지표로 <b>우리 실험의 일치도</b>를 보고하도록 합니다.</p>
    </section>
    <section className="panel">
      <h2>2. 비교 지표</h2>
      <Eq>dᵢ = HR_rPPG(tᵢ) − HR_ref(tᵢ)      (|t_rPPG − t_ref| ≤ 허용창 인 짝만 사용)<br />MAE = mean|dᵢ|     RMSE = √mean(dᵢ²)     편향 = mean(dᵢ)<br />Bland–Altman:  x = (rPPG + ref)/2,  y = d,   일치 한계(LoA) = 편향 ± 1.96·SD(d)</Eq>
      <p>상관계수만으로는 일치를 말할 수 없습니다(두 기기가 같이 오르내리면 편향이 커도 r이 높음). 또 0.5초마다 나오는 추적값은 서로 자기상관이 커서 n을 독립 표본 수로 보면 안 됩니다. 세션 평균 단위로 비교하거나 블록 단위로 묶어 보고하세요.</p>
    </section>
    <section className="panel">
      <h2>3. 불확도 요인과 실험 조건표</h2>
      <table><thead><tr><th>요인</th><th>수준(예)</th><th>예상 영향</th></tr></thead><tbody>
        <tr><td>조도</td><td>밝은 창가 / 일반 실내 / 어두운 방</td><td>산탄잡음, ROI 평균 잡음 ↑</td></tr>
        <tr><td>광원</td><td>자연광 / LED / 형광등</td><td>깜빡임 aliasing</td></tr>
        <tr><td>거리</td><td>30 / 60 cm</td><td>ROI 화소 수 N ↓ → 잡음 ↑</td></tr>
        <tr><td>움직임</td><td>정지 / 말하기 / 고개 끄덕임</td><td>정반사·박스 흔들림</td></tr>
        <tr><td>피부·화장</td><td>참가자별</td><td>AC/DC, 정반사 비율</td></tr>
        <tr><td>측정 시간</td><td>30 / 60 / 120 s</td><td>HRV 통계 안정성</td></tr>
      </tbody></table>
      <Note title="교수 노트 · 연구윤리">학생끼리 측정할 때도 얼굴 영상은 저장되지 않고(앱은 피부색 평균값만 저장) 의료적 판단에 쓰지 않는다는 점을 먼저 안내하세요. 수업 밖 연구로 확장해 피험자 데이터를 모은다면 소속 기관의 IRB 절차를 따라야 합니다.</Note>
    </section>
    <Ask items={[
      'rPPG와 워치의 편향이 +3 BPM, LoA가 ±12 BPM이라면 이 앱을 어떤 용도에는 쓸 수 있고 어떤 용도에는 쓸 수 없는가?',
      'Health Connect 데이터로 비교할 때 30초 허용창이 결과를 어떻게 왜곡할 수 있는가?',
    ]} />
  </>;
}

// ───────────────────────── 가상 실험 ─────────────────────────
function Simulator() {
  const [p, setP] = useState({ hr: 72, dur: 15, fps: 30, noise: 0.1, pulsePct: 0.4, motionPct: 0, seed: 1 });
  const r = useMemo(() => runPipeline(p), [p]);
  const set = k => e => setP(o => ({ ...o, [k]: +e.target.value }));
  const fs = r.fs, n = r.G.length;
  const tAxis = i => i / fs;
  const show = Math.min(n, Math.round(10 * fs));
  const mg = r.G.reduce((s, x) => s + x, 0) / n;
  const norm = a => { const m = Math.max(...a.map(Math.abs)) || 1; return a.map(x => x / m); };
  const pb = norm(r.posBvp), gb = norm(r.gBvp);
  const pmax = Math.max(...r.sp.power), gmax = Math.max(...r.sg.power);
  const errP = r.sp.f0 * 60 - r.trueHr, errG = r.sg.f0 * 60 - r.trueHr;
  const sliders = [
    ['실제 심박 (BPM)', 'hr', 45, 160, 1], ['분석 창 길이 (s)', 'dur', 5, 30, 1], ['카메라 프레임률 (fps)', 'fps', 10, 60, 1],
    ['화소평균 잡음 σ (LSB)', 'noise', 0, 0.6, 0.01], ['맥파 진폭 (녹색, %)', 'pulsePct', 0.05, 1, 0.01], ['움직임 진폭 (%)', 'motionPct', 0, 3, 0.1],
  ];
  return <>
    <section className="panel">
      <div className="panel-heading"><h2>조건 설정</h2><div className="actions"><button onClick={() => setP(o => ({ ...o, seed: o.seed + 1 }))}>잡음 다시 생성</button><button onClick={() => setP({ hr: 72, dur: 15, fps: 30, noise: 0.1, pulsePct: 0.4, motionPct: 0, seed: 1 })}>초기화</button></div></div>
      <div className="controls">{sliders.map(([label, k, mn, mx, st]) => (
        <label key={k}>{label}<div className="slider"><input type="range" min={mn} max={mx} step={st} value={p[k]} onChange={set(k)} /><b>{p[k]}</b></div></label>
      ))}</div>
      <p className="muted">합성 모델: 박동열(호흡성 변동 포함) → 맥파(수축기 + 중복파) → 채널별 맥동(R:G:B = 0.33:0.77:0.53) + 밝기 변화·백색 정반사(움직임, 1.1·1.7 Hz) + 화소평균 잡음. 처리는 앱과 동일(30 Hz 재샘플링 → POS → 0.7–3 Hz → DFT)합니다.</p>
    </section>
    <div className="metrics">
      <div><span>실제 심박</span><strong>{r.trueHr.toFixed(1)} <small>BPM</small></strong></div>
      <div><span>POS 추정 (SNR)</span><strong style={{ color: Math.abs(errP) < 5 ? '#16896d' : '#dc6073' }}>{(r.sp.f0 * 60).toFixed(1)} <small>({r.sp.snr.toFixed(1)} dB)</small></strong></div>
      <div><span>녹색 단일 추정 (SNR)</span><strong style={{ color: Math.abs(errG) < 5 ? '#16896d' : '#dc6073' }}>{(r.sg.f0 * 60).toFixed(1)} <small>({r.sg.snr.toFixed(1)} dB)</small></strong></div>
      <div><span>주파수 분해능 1/T</span><strong>{(60 / p.dur).toFixed(1)} <small>BPM</small></strong></div>
    </div>
    <section className="panel"><h2>① 녹색 채널 원신호 (정규화, 처음 10초)</h2>
      <SvgChart height={170} xLabel="시간 (s)" yLabel="ΔG/G (%)" series={[{ name: 'G (재샘플링)', color: '#159aa3', data: r.G.slice(0, show).map((v, i) => [tAxis(i), (v / mg - 1) * 100]) }]} />
    </section>
    <section className="panel"><h2>② 추출 맥파 비교 (0.7–3 Hz, 정규화)</h2>
      <SvgChart height={190} xLabel="시간 (s)" series={[
        { name: 'POS', color: '#dc6073', data: pb.slice(0, show).map((v, i) => [tAxis(i), v]) },
        { name: '녹색 단일', color: '#2b6cb0', width: 1.2, data: gb.slice(0, show).map((v, i) => [tAxis(i), v]) },
      ]} />
    </section>
    <section className="panel"><h2>③ 스펙트럼 (Hann + DFT)</h2>
      <SvgChart height={200} xLabel="BPM" yZero series={[
        { name: 'POS', color: '#dc6073', data: r.sp.freqs.map((f, i) => [f * 60, r.sp.power[i] / pmax]) },
        { name: '녹색 단일', color: '#2b6cb0', width: 1.2, data: r.sg.freqs.map((f, i) => [f * 60, r.sg.power[i] / gmax]) },
      ]} marks={[{ x: r.trueHr, label: `실제 ${r.trueHr.toFixed(0)}`, color: '#16896d' }]} />
    </section>
    <section className="panel"><h2>해 볼 것</h2><ol className="rp-list">
      <li>움직임 0 % → 1 % → 2 %: 녹색 단일 추정이 어디에 고정되는가? 움직임 주파수(1.1 Hz = 66 BPM)와 비교하라.</li>
      <li>움직임 0 %, 잡음 0.1 → 0.4: 두 방법의 SNR 하락을 비교하라. 왜 정지 상태에서는 녹색 단일이 유리할 수 있는가?</li>
      <li>분석 창 5 s vs 20 s: 분해능(1/T)과 추정 오차, 2고조파 오검출 빈도를 비교하라.</li>
      <li>프레임률 10 fps: 재샘플링 후에도 추정이 가능한 이유를 나이퀴스트로 설명하라.</li>
    </ol></section>
  </>;
}

// ───────────────────────── 실습 가이드 ─────────────────────────
function Labs() {
  return <>
    <section className="panel">
      <h2>실습 개요</h2>
      <table><thead><tr><th>Lab</th><th>주제</th><th>준비물</th><th>시간(권장)</th></tr></thead><tbody>
        <tr><td>0</td><td>앱 설치·설정, MATLAB 환경</td><td>안드로이드 폰(8.0+), PC</td><td>20분</td></tr>
        <tr><td>1</td><td>기본 측정과 반복성</td><td>폰</td><td>30분</td></tr>
        <tr><td>2</td><td>조건 실험(조명·거리·움직임)과 잡음 측정</td><td>폰, 스탠드</td><td>50분</td></tr>
        <tr><td>3</td><td>MATLAB 재분석 — 앱과 같은 결과 재현</td><td>PC, MATLAB R2020a+</td><td>40분</td></tr>
        <tr><td>4</td><td>워치·스트랩 비교와 Bland–Altman</td><td>BLE 심박 기기(선택)</td><td>40분</td></tr>
        <tr><td>5</td><td>알고리즘 변형: 녹색 단일 vs POS, 창 길이</td><td>PC</td><td>40분</td></tr>
        <tr><td>6</td><td>(심화) 지터가 HRV에 미치는 영향 검증</td><td>PC</td><td>40분</td></tr>
      </tbody></table>
      <p className="muted">폰이나 워치가 없는 학생은 <a href={LINKS.sampleZip}>예제 세션 데이터</a>(교육용 합성 데이터, 참값 포함)로 Lab 3–6을 수행할 수 있습니다.</p>
    </section>

    <section className="panel">
      <h2>Lab 0 · 설치와 설정</h2>
      <ol className="rp-list">
        <li><a href={LINKS.apk} target="_blank" rel="noreferrer">GitHub 릴리스</a>에서 최신 <code>rppg-N.apk</code>를 폰으로 내려받아 설치합니다. "출처를 알 수 없는 앱 설치"를 한 번 허용해야 합니다.</li>
        <li>앱 첫 화면 → 메뉴(⋮) → <b>기본 설정</b>: 나이·성별 입력(필수), 측정 시간 60초, <b>"측정 완료 시 자동 저장"</b> 체크 → 저장. 설정 전에는 측정 버튼이 잠겨 있습니다.</li>
        <li>(선택) 메뉴 → <b>워치 연동</b>: BLE 심박(가슴 스트랩, 심박 브로드캐스트를 켠 가민·폴라 워치) 검색·선택 또는 Health Connect 권한.</li>
        <li>(선택) 메뉴 → <b>체질 진단</b>: 12문항 설문.</li>
        <li>PC: <a href={LINKS.matlabZip}>rppg_matlab.zip</a>을 풀어 MATLAB 현재 폴더로 지정하고, 명령창에 <code>rppg_analyze</code>를 입력합니다. 파일 선택 창에서 취소하면 합성 데이터 데모가 실행됩니다.</li>
      </ol>
    </section>

    <section className="panel">
      <h2>Lab 1 · 기본 측정과 반복성</h2>
      <ol className="rp-list">
        <li>밝은 실내, 폰을 스탠드에 고정, 얼굴이 점선 타원 안에 들어오게(30–50 cm) 앉습니다.</li>
        <li>측정 시작 → 60초 동안 움직이지 않고 편하게 호흡합니다. 같은 조건으로 3회 반복합니다.</li>
        <li>각 회차의 rPPG BPM, SNR, 스트레스 점수(또는 "신호 불충분"), 박동 검출률을 기록합니다.</li>
        <li>측정 직후 손목 맥박 15초 × 4로 직접 센 값도 기록합니다(저비용 기준값).</li>
      </ol>
      <table><thead><tr><th>회차</th><th>rPPG BPM</th><th>SNR (dB)</th><th>스트레스</th><th>검출률</th><th>촉진 맥박</th></tr></thead><tbody>
        {[1, 2, 3].map(i => <tr key={i}><td>{i}</td><td></td><td></td><td></td><td></td><td></td></tr>)}
      </tbody></table>
      <p><b>분석:</b> 반복측정 표준편차(반복성)와 촉진 맥박 대비 오차를 계산하세요.</p>
    </section>

    <section className="panel">
      <h2>Lab 2 · 조건 실험과 잡음 측정</h2>
      <ol className="rp-list">
        <li>강의 5의 불확도 요인 표에서 2가지 요인을 골라 2×2 조건을 설계합니다(예: 조도 밝음/어두움 × 정지/말하기).</li>
        <li>조건별 60초 × 2회 측정, 자동 저장된 파일 이름과 조건을 기록합니다.</li>
        <li>MATLAB에서 ROI 평균의 잡음을 추정합니다. 맥파 대역 밖(5–15 Hz)의 파워가 잡음 바닥입니다.</li>
      </ol>
      <Code>{`% rppg_analyze 실행 후 (작업공간의 Y = 30 Hz 재샘플링 RGB)
g  = Y(:,2);
hf = g - movmean(g, 5);              % 고주파 성분만 남김 (≈ 6 Hz 이상)
fprintf('녹색 ROI 평균 잡음 σ ≈ %.3f LSB (프레임 간)\\n', std(hf) * sqrt(5/4));`}</Code>
      <p><b>분석:</b> 조건별 SNR·오차·잡음 σ를 표로 만들고 강의 2의 √N 예측과 비교하세요.</p>
    </section>

    <section className="panel">
      <h2>Lab 3 · MATLAB 재분석</h2>
      <ol className="rp-list">
        <li>폰을 USB로 PC에 연결(파일 전송 모드) → <code>내장 저장공간/Download/rPPG</code>의 3개 파일을 복사합니다.<br /><span className="muted">_raw.csv(프레임별 ROI 평균 RGB) · _hr.csv(앱 표시 심박·워치 심박) · _summary.txt(앱 결과 요약)</span></li>
        <li><code>rppg_analyze</code> 실행 → <code>_raw.csv</code> 선택. 명령창에 앱 요약과 MATLAB 재계산 결과가 함께 출력됩니다.</li>
        <li>그림 1의 4번째 그래프에서 <b>rPPG(MATLAB)</b>와 <b>rPPG(앱)</b> 곡선이 겹치는지 확인합니다(같은 알고리즘이므로 거의 일치해야 함).</li>
        <li>결과는 <code>..._matlab.mat</code>로 자동 저장됩니다.</li>
      </ol>
      <p><b>분석:</b> 앱과 MATLAB 결과가 다르다면 원인을 찾아보세요. 힌트: 얼굴이 잠깐 사라졌을 때 앱은 버퍼를 초기화합니다(rppg_longest_segment.m).</p>
    </section>

    <section className="panel">
      <h2>Lab 4 · 기준기기 비교와 Bland–Altman</h2>
      <ol className="rp-list">
        <li>BLE 심박 기기를 연동하고 60–120초 측정합니다(워치 데이터가 _hr.csv에 source=2로 저장됨).</li>
        <li><code>rppg_analyze</code> 실행 후 아래 코드를 이어서 실행합니다.</li>
      </ol>
      <Code>{`pairs = [];
for i = 1:numel(trkWall)
    if isnan(T.shown(i)), continue; end
    [d, j] = min(abs(watch(:,1) - trkWall(i)));
    if d <= 3, pairs(end+1,:) = [T.shown(i), watch(j,2)]; end %#ok<AGROW>
end
m = mean(pairs, 2);  d = pairs(:,1) - pairs(:,2);
bias = mean(d);  loa = 1.96*std(d);
figure; plot(m, d, 'o'); hold on; grid on;
yline(bias, 'k-', sprintf('편향 %.1f', bias));
yline(bias+loa, 'r--', '+1.96 SD');  yline(bias-loa, 'r--', '-1.96 SD');
xlabel('(rPPG + 워치)/2 [BPM]');  ylabel('rPPG − 워치 [BPM]');
title(sprintf('Bland–Altman (n=%d, LoA %.1f ~ %.1f BPM)', numel(d), bias-loa, bias+loa));`}</Code>
      <p><b>분석:</b> 편향·LoA를 보고하고, 0.5초 간격 추적값의 자기상관 때문에 n이 과대평가된다는 점을 논의하세요(강의 5).</p>
    </section>

    <section className="panel">
      <h2>Lab 5 · 알고리즘 변형</h2>
      <p><b>(a) 녹색 단일 채널 vs POS</b> — 같은 데이터에서 두 방법 비교:</p>
      <Code>{`g  = Y(:,2) / mean(Y(:,2)) - 1;
bg = rppg_bandpass(g, fs, 0.7, 3.0);
[fg, sg] = rppg_spectral_peak(bg, fs, 0.7, 3.0);
fprintf('녹색 단일: %.1f BPM (SNR %.1f dB) | POS: %.1f BPM (SNR %.1f dB)\\n', fg*60, sg, f0*60, snrAll);`}</Code>
      <p><b>(b) 창 길이</b> — <code>rppg_hr_track.m</code>을 <code>my_hr_track.m</code>으로 복사하고 <code>10</code>(창 길이)과 <code>10.2</code>를 5, 20으로 바꿔 추적 곡선의 매끄러움·지연·오차를 비교합니다.</p>
      <p><b>(c) 대역</b> — 0.7–3.0 Hz를 0.7–4.0 Hz로 넓혔을 때 정지 측정의 SNR 변화를 관찰합니다.</p>
    </section>

    <section className="panel">
      <h2>Lab 6 · (심화) 지터–HRV 오차 전파 검증</h2>
      <p>강의 4의 식 RMSSD²_측정 ≈ RMSSD²_참 + 6σ² 를 합성 데이터로 검증합니다.</p>
      <Code>{`fs = 30;
for nz = [0 0.05 0.1 0.2 0.3]
    [t, ~, rgb, ~, truth] = rppg_synthetic(72, 90, fs, nz);
    [~, Y] = rppg_resample(t, rgb, fs);
    H  = rppg_pos(Y(:,1), Y(:,2), Y(:,3), fs);
    fc = truth.hrBpm / 60;
    R  = rppg_hrv(rppg_bandpass(H, fs, max(0.6, fc-0.6), fc+0.6), fs, truth.hrBpm);
    if isempty(R), fprintf('잡음 %.2f: 검출 실패\\n', nz); continue; end
    sR = sqrt(max(R.rmssdMs^2 - truth.rmssdMs^2, 0) / 6);   % RMSSD로 역산한 지터
    sS = sqrt(max(R.sdnnMs^2  - truth.sdnnMs^2,  0) / 2);   % SDNN으로 역산한 지터
    fprintf('잡음 %.2f | RMSSD 참 %3.0f 측정 %3.0f | SDNN 참 %3.0f 측정 %3.0f | σ(RMSSD) %4.1f ms, σ(SDNN) %4.1f ms | 검출률 %3.0f%%\\n', ...
        nz, truth.rmssdMs, R.rmssdMs, truth.sdnnMs, R.sdnnMs, sR, sS, 100*R.beatYield);
end`}</Code>
      <p><b>분석:</b> 두 방식으로 역산한 σ가 비슷하면 독립 지터 모델이 타당합니다. 다르다면 어떤 가정(독립성, 누락 박동, 이상값 제거)이 깨졌는지 논의하세요.</p>
    </section>

    <section className="panel">
      <h2>보고서 양식과 평가 기준</h2>
      <table><thead><tr><th>항목</th><th>내용</th><th>배점</th></tr></thead><tbody>
        <tr><td>실험 설계</td><td>측정량·기준값·조건·반복 수를 명시했는가</td><td>20</td></tr>
        <tr><td>데이터·처리</td><td>파일 목록, 사용 함수·변경한 파라미터를 재현 가능하게 기록</td><td>20</td></tr>
        <tr><td>결과</td><td>표·그림(스펙트럼, 추적 비교, Bland–Altman)과 수치(MAE, 편향, LoA, SNR)</td><td>30</td></tr>
        <tr><td>해석</td><td>센서 원리(강의 1–2)·신호처리(강의 3–4)로 결과를 설명</td><td>20</td></tr>
        <tr><td>한계·윤리</td><td>불확도, 일반화 한계, 개인정보·비의료 용도 명시</td><td>10</td></tr>
      </tbody></table>
    </section>
  </>;
}

// ───────────────────────── 다운로드 ─────────────────────────
function Downloads() {
  const items = [
    ['안드로이드 앱 (APK)', 'GitHub 릴리스의 최신 rppg-N.apk. 서명키가 고정되어 있어 새 버전은 덮어쓰기 설치됩니다.', LINKS.apk, '릴리스 페이지'],
    ['MATLAB 알고리즘 (15개 파일)', '앱과 동일한 POS·필터·스펙트럼·HRV·체질 채점 + 분석 스크립트 rppg_analyze.m. 툴박스 불필요, R2020a 이상.', LINKS.matlabZip, 'rppg_matlab.zip'],
    ['예제 세션 데이터', '앱 저장 형식의 교육용 합성 데이터 60초(참값: HR 74.6 BPM, SDNN 41 ms, RMSSD 46 ms) + 가상 BLE 워치 심박.', LINKS.sampleZip, 'rppg_sample_session.zip'],
    ['강의 영상 · 3D 그림', 'PPG 광학 원리 애니메이션(MP4, 약 1분, 720p)과 강의용 3D 그림 PNG 5장(오른쪽 클릭 → 이미지 저장).', '/media/ppg_optics.mp4', 'ppg_optics.mp4'],
    ['안드로이드 소스 코드', 'Kotlin · CameraX · ML Kit · Health Connect. GitHub Actions로 APK 자동 빌드.', LINKS.source, 'GitHub (rppg 브랜치)'],
    ['MATLAB 소스 (온라인)', '함수별 설명과 앱 코드 대응표(README).', LINKS.matlabSrc, 'GitHub matlab/'],
  ];
  return <>
    <section className="panel"><h2>내려받기</h2>
      <div className="rp-dl">{items.map(([t, d, href, label]) => (
        <div className="tile" key={t}><h3>{t}</h3><p>{d}</p><a className="rp-btn" href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer" download={href.startsWith('/') ? '' : undefined}>⬇ {label}</a></div>
      ))}</div>
    </section>
    <section className="panel"><h2>앱 저장 파일 형식</h2>
      <table><thead><tr><th>파일</th><th>열</th><th>설명</th></tr></thead><tbody>
        <tr><td>*_raw.csv</td><td>t_s, wall_s, R, G, B, face</td><td>프레임별 ROI 평균 RGB(0–255). t_s는 센서 타임스탬프(첫 프레임 0), wall_s는 측정 시작 기준 시간(워치와 같은 축). face=0이면 얼굴 미검출(RGB=0)</td></tr>
        <tr><td>*_hr.csv</td><td>t_s, bpm, source</td><td>source=1 앱의 rPPG 표시값(0.5초 간격), source=2 워치 심박</td></tr>
        <tr><td>*_summary.txt</td><td>key=value</td><td>앱 버전, 시작 시각, 프로필, BPM, 워치 MAE, 스트레스 점수·√SI·RMSSD·SDNN·검출률, 체질</td></tr>
      </tbody></table>
      <p className="muted">영상은 저장하지 않습니다. 파일은 폰의 다운로드/rPPG 폴더에만 생기며 외부로 전송되지 않습니다.</p>
    </section>
    <section className="panel"><h2>참고 문헌</h2><ol className="rp-list">
      <li>W. Verkruysse, L. O. Svaasand, J. S. Nelson, "Remote plethysmographic imaging using ambient light," Optics Express 16(26), 21434–21445, 2008.</li>
      <li>W. Wang, A. C. den Brinker, S. Stuijk, G. de Haan, "Algorithmic Principles of Remote PPG," IEEE Trans. Biomed. Eng. 64(7), 1479–1491, 2017.</li>
      <li>G. de Haan, V. Jeanne, "Robust Pulse Rate From Chrominance-Based rPPG," IEEE Trans. Biomed. Eng. 60(10), 2878–2886, 2013.</li>
      <li>R. M. Baevsky, A. G. Chernikova, "Heart rate variability analysis: physiological foundations and main methods," Cardiometry 10, 2017.</li>
      <li>ANSI/CTA-2065-A, Physical Activity Monitoring for Heart Rate, Consumer Technology Association, 2023.</li>
    </ol></section>
  </>;
}

const PAGES = [Lecture1, Lecture2, Lecture3, Lecture4, Lecture5, Simulator, Labs, Downloads];
const SUBTITLES = [
  '광학식 체적 센서로서의 PPG · Beer–Lambert · 이색성 반사 모델',
  'CMOS 이미지센서 잡음 · 공간평균 √N · AE/AWB · 깜빡임 · 지터',
  'ROI → 재샘플링 → POS → 버터워스 → 스펙트럼 · SNR',
  'RR·SDNN·RMSSD·Baevsky SI · 지터 오차 전파 · 신뢰도 판정',
  '기준센서 · MAE/RMSE/편향 · Bland–Altman · 불확도',
  '브라우저에서 바로 돌려 보는 앱과 같은 알고리즘',
  '앱 측정 → 파일 저장 → MATLAB 재분석 → 보고서',
  'APK · MATLAB · 예제 데이터 · 소스 코드',
];

export function RppgPage({ idx }) {
  const Page = PAGES[idx] || Lecture1;
  return <>
    <header>
      <div><div className="eyebrow">BIOMEDICAL SENSOR / rPPG · 센서공학 강의·실습</div><h1>{RPPG_STAGES[idx]}</h1><p>{SUBTITLES[idx]}</p></div>
      <div className="rp-head-actions"><span className="pill">● 교수용 강의자료</span><button className="rp-print" onClick={() => window.print()}>인쇄 / PDF</button></div>
    </header>
    <Page />
    <footer>카메라 rPPG · 스트레스 · 체질 결과는 교육·연구용 추정치이며 의료적 진단이 아닙니다.</footer>
  </>;
}
