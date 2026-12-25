// 五幕式线性研学：步骤定义。文字取自资料包（03 儿童课程脚本录音稿、02 建筑知识库、01 路线与空间）。
// 每一步只做一件事：type 决定舞台呈现与引导方式；task 决定需要孩子完成什么动作才开放“下一步”。
export const ACTS = [
  {id: 1, title: '进入故宫'},
  {id: 2, title: '沿中轴线行走'},
  {id: 3, title: '走进太和殿'},
  {id: 4, title: '建筑细节探索'},
  {id: 5, title: '研学挑战与出发'},
]

export function buildSteps(data) {
  const n = data.course.narration
  const st = data.stationById
  const k = data.knowledgeById
  const steps = [
    // ---------- 第一幕 ----------
    {act: 1, id: 'enter', type: 'hero', title: '进入故宫', story: data.course.intro, button: '走进紫禁城'},
    // ---------- 第二幕 ----------
    {act: 2, id: 'roof-guess', type: 'roof-guess', title: '先猜一猜', text: data.course.roofGuessPrompt, button: '记下选择，出发'},
    {act: 2, id: 'S01', type: 'station', station: 'S01', title: '午门 · 出发', text: n.S01, button: '向北走，去找太和门'},
    {act: 2, id: 'S02', type: 'station', station: 'S02', title: '太和门 · 两道门', text: n.S02, button: '继续向北'},
    {act: 2, id: 'S03', type: 'station', station: 'S03', title: '太和殿 · 三大殿第一座', text: `${st.S03.kid}`, button: '继续向北'},
    {act: 2, id: 'S04', type: 'station', station: 'S04', title: '中和殿 · 像一把方伞', text: n.S04, button: '继续向北'},
    {act: 2, id: 'S05', type: 'station', station: 'S05', title: '保和殿 · 路线的终点', text: n.S05.split('。').slice(0, 1).join('') + '。', button: '回到太和殿，走近看看', preload: true},
    // ---------- 第三幕 ----------
    {act: 3, id: 'hall-look', type: 'hall', view: 'hall', preset: 'front', title: '看看大殿站得有多高', text: n.S03roof.split('转到斜上方')[0], button: '继续',
      task: {type: 'rotate', label: '拖动画面，绕到大殿侧面看一看', fallbackLabel: '点一点“斜上方”，换个角度看大殿'}, controls: true},
    {act: 3, id: 'hall-roof', type: 'hall', view: 'hall', preset: 'oblique', title: '找到正脊', text: '转到斜上方。' + n.S03roof.split('转到斜上方')[1], button: '开始探索细节',
      task: {type: 'zoom', label: '放大看看屋顶最高处的长正脊（双指或滚轮）', fallbackLabel: '点一点“斜上方”或“俯视”，看看屋顶最高处的正脊'}, controls: true},
    // ---------- 第四幕 ----------
    {act: 4, id: 'K02', type: 'hotspot', hotspot: 'K02', title: '屋顶：两道檐与一条长脊', text: k.K02.kid, button: '下一个细节'},
    {act: 4, id: 'K03', type: 'hotspot', hotspot: 'K03', title: '屋脊神兽：数一数队伍', text: k.K03.kid, button: '下一个细节'},
    {act: 4, id: 'K04', type: 'hotspot', hotspot: 'K04', title: '斗栱：谁托着屋檐', text: k.K04.kid, button: '下一个细节'},
    {act: 4, id: 'K06', type: 'hotspot', hotspot: 'K06', title: '台基：三层大石台', text: k.K06.kid, button: '下一个细节'},
    {act: 4, id: 'K07', type: 'hotspot', hotspot: 'K07', title: '丹陛石：台阶中间的长石', text: k.K07.kid, button: '下一个细节'},
    {act: 4, id: 'rear', type: 'hotspot', hotspot: 'K08', view: 'rear', title: '转到殿后：云龙阶石', text: '点一下“看殿后”。两边的石阶一级一级，中间却有一整块斜石。', button: '去迎接挑战'},
    // ---------- 第五幕 ----------
    ...data.quiz.questions.map((q) => ({act: 5, id: q.id, type: 'question', quiz: q.id, title: `研学挑战 ${q.id}`})),
    {act: 5, id: 'result', type: 'result', title: '学习成果', button: '选两项现场任务'},
    {act: 5, id: 'tasks', type: 'tasks', title: '选两项现场任务', button: '生成我的任务卡'},
    {act: 5, id: 'card', type: 'card', title: '我的现场探索任务卡', button: '我准备好出发了'},
    {act: 5, id: 'depart', type: 'depart', title: '出发'},
  ]
  return steps
}

/** 当前步骤所属幕及幕内序号 */
export function actOf(steps, index) {
  const act = steps[index]?.act ?? 1
  const inAct = steps.filter((s) => s.act === act)
  return {act, title: ACTS.find((a) => a.id === act)?.title || '', index: inAct.findIndex((s) => s.id === steps[index]?.id), total: inAct.length}
}
