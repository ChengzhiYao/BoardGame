// 落地页 / 游戏介绍的固定配音稿（只有这些文字能被合成，防滥用）。{cue} 不用，排版标记 !!…!! ((…)) 会被转成 Fish 语气。
export const INTRO: Record<string, { zh: string; en: string }> = {
  soup: { zh: '一个诡异的故事，一个藏起来的真相。你们只能问是非题——主持人只会回答：是，不是，无关。猜到了，就揭晓汤底。', en: 'A strange story, and a hidden truth. You can only ask yes-or-no questions — and the host will only answer yes, no, or irrelevant. When you think you know, reveal the truth.' },
  jbs: { zh: '五个嫌疑人，一具尸体。没坐满的位置，AI 会替你补上——它们会撒谎，会甩锅，甚至会栽赃你。搜证，对质，最后，指认凶手。', en: 'Five suspects. One body. The AI fills every empty seat — and it lies, deflects, and may even frame you. Search for evidence, confront them, and name the killer.' },
  coc: { zh: '你是一名调查员。每一次行动，都会掷骰检定；看见了不该看的东西，理智就会流失。线索要你自己拼起来——AI 守密人，绝不喂答案。', en: 'You are an investigator. Every action is a real dice check, and seeing what you should not costs you sanity. Piece the clues together yourself — the AI Keeper never hands you the answer.' },
  botc: { zh: '天黑，请闭眼。AI 说书人给每个人发一个隐藏身份。白天讨论，提名，投票处决……((恶魔，就坐在你们中间。))', en: 'Night falls. Close your eyes. The AI storyteller deals everyone a hidden role. By day you argue, nominate, and vote to execute… ((and the demon is sitting among you.))' },
  dnd: { zh: '选一个职业，组好你的队伍。AI 地下城主讲故事，骰子和伤害由引擎真实计算。打怪，升级，捡装备——小心，别掷出一。', en: 'Pick a class and gather your party. The AI Dungeon Master tells the story, while a real engine rolls the dice. Fight, level up, loot — and try not to roll a one.' },
  story: { zh: '今晚想听什么？网上收集来的真实经历，或者按你的心意现讲的新故事。真人一样的声音慢慢讲给你听——吓人的地方，灯会暗下来。', en: 'What do you want to hear tonight? A real experience someone shared online, or a brand-new story told just for you — read aloud in a real-sounding voice. When it gets scary, the lights go down.' },
  td: { zh: '告诉 AI 你们在哪，能玩多大，哪些话题不能碰。它会现场出题，贴合在场的每一个人，绝不重样。', en: 'Tell the AI where you are, how far you’ll go, and what’s off-limits. It writes prompts on the spot, made for everyone in the room — and never repeats.' },
  mcc: { zh: '轮流抽牌。抽到诅咒猫，你就出局——除非你手里，还有护符。最后活着的那只猫，赢。', en: 'Take turns drawing cards. Draw the cursed cat and you’re out — unless you still hold a charm. The last cat standing wins.' },
  demo_surface: { zh: '他每天晚上九点，都会给隔壁打一个电话。响三声，就挂。十二年，从没断过。直到那天晚上——电话，被接起来了。他听了两秒，挂掉。然后，报了警。', en: 'Every night at nine, he called the house next door. Three rings, then he hung up. Twelve years, never missed. Until one night — someone picked up. He listened for two seconds, hung up… and called the police.' },
  demo_truth: { zh: '隔壁住着一位独居的老太太。他们约好：每晚九点他打过去，响三声就挂——意思是，我在，你也好好的。十二年，她从来不接。那天，电话被接起来了。((听筒里，是一个陌生男人，在喘气。))', en: 'Next door lived an old woman, alone. Their deal: every night at nine, three rings, then hang up — meaning, I’m here, and you’re all right. For twelve years she never answered. That night, someone did. ((On the line, a strange man was breathing.))' },
  // 作品集（jestazyao.com）宣传片旁白——只用于生成作品集里的演示视频
  pf_1: { zh: '它一开始，只是一个两个人、在工作日晚上玩的剧本杀。', en: 'It started as one murder mystery — for two people, on a weeknight.' },
  pf_2: { zh: '五个月，将近五百次更新之后，它变成了一整个游戏夜。九款游戏，一个 AI 引擎，四百多位玩家。', en: 'Five months and nearly five hundred releases later, it is a whole game night. Nine games. One AI engine. More than four hundred players.' },
  pf_3: { zh: '在任何人坐下之前，AI 就写好了整个案子。空着的座位，它来坐……((而且它从不剧透自己的结局。))', en: 'The AI writes the case before anyone sits down. It plays every empty seat… ((and it never spoils its own ending.))' },
  pf_4: { zh: '每天晚上，都有一个新的怪谈被写好、配好音，在等你——像凌晨两点，朋友发来的一条语音。', en: 'Every night, a new ghost story is written, voiced, and waiting — told like a voice note at two in the morning.' },
  pf_5: { zh: '每天一道所有人一起猜的谜题。好友，排行榜，表情贴纸——还有随时可以中途加入的牌桌。', en: 'A daily puzzle everyone shares. Friends, rankings, stickers — and open tables you can walk into, mid-game.' },
  pf_6: { zh: '一个人设计、开发、运营。今晚……((主持人，是 AI。))', en: 'Designed, built and run by one person. Tonight… ((the host is AI.))' },
};
