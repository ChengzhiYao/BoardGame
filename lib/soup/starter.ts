// 第一次玩海龟汤的人先来一碗简单的:逻辑直白、问五六个问题就能拼出来,让新手先体会到「原来这样玩」。
// 只在房间里所有人都从没喝过汤时用(见 app/api/soup/generate)。
export type Starter = { title: string; surface: string; bottom: string };

const ZH: Starter[] = [
  {
    title: '一杯水',
    surface: '一个男人走进酒吧,向酒保要一杯水。酒保没倒水,反而突然从柜台下掏出一把枪对准他。男人愣了一下,说了声「谢谢」,转身就走了。为什么?',
    bottom: '男人一直在打嗝,想喝水止嗝。酒保看出来了,用枪吓了他一跳——打嗝被吓好了,他也就不需要那杯水了,所以道谢离开。(枪没有子弹,只是吓人用的。)',
  },
  {
    title: '十楼和十五楼',
    surface: '小美住在十五楼。每天下班,她坐电梯只到十楼,再走楼梯爬上十五楼。可是下雨天,她会直接坐电梯到十五楼。为什么?',
    bottom: '小美个子很矮,站在电梯里只够得着「10」那个按钮。下雨天她手里有伞,可以用伞尖去按「15」,所以就能直接坐到家门口那层。',
  },
  {
    title: '停在酒店门口',
    surface: '小明把车开到一家酒店门口停下,刚停稳,他就知道自己破产了。为什么?',
    bottom: '小明在和朋友玩大富翁。他的棋子(一辆小汽车)走到了别人家盖了酒店的格子上,要付一大笔过路费,手里的钱不够,当场破产。',
  },
  {
    title: '关灯',
    surface: '阿海每晚都要上班到天亮。有一晚他太困了,关掉灯就去睡了。第二天醒来看到新闻,他痛哭不已。为什么?',
    bottom: '阿海是海边灯塔的看守人。他关掉了灯塔的灯,夜里有一艘船看不到灯塔,撞上了礁石沉没。他从新闻里知道是自己害的。',
  },
];

const EN: Starter[] = [
  {
    title: 'A Glass of Water',
    surface: 'A man walks into a bar and asks the bartender for a glass of water. Instead, the bartender pulls a gun from under the counter and points it at him. The man pauses, says "Thank you," and walks out. Why?',
    bottom: 'The man had the hiccups and wanted water to stop them. The bartender noticed and scared him with the (unloaded) gun instead. The scare cured his hiccups, so he no longer needed the water — he thanked him and left.',
  },
  {
    title: 'Tenth Floor',
    surface: 'Mia lives on the 15th floor. Every day after work she takes the elevator to the 10th floor and walks the last five flights. But on rainy days she rides the elevator all the way to 15. Why?',
    bottom: 'Mia is very short and can only reach the button for floor 10. On rainy days she carries an umbrella and uses its tip to press 15.',
  },
  {
    title: 'Parked at the Hotel',
    surface: 'A man pushes his car up to a hotel and stops. The moment he does, he knows he is bankrupt. Why?',
    bottom: 'He is playing Monopoly. His token is the little car, and he landed on a space where another player has built a hotel. He cannot pay the rent, so he is bankrupt.',
  },
  {
    title: 'Lights Out',
    surface: 'Every night Sam works until dawn. One night he was so tired that he switched off the light and went to sleep. The next morning he saw the news and broke down crying. Why?',
    bottom: 'Sam is a lighthouse keeper. He switched off the lighthouse lamp, and during the night a ship could not see the rocks and was wrecked. He learned from the news that it was his fault.',
  },
];

export function pickStarter(lang: 'zh' | 'en', seed = Math.random()): Starter {
  const list = lang === 'en' ? EN : ZH;
  return list[Math.floor(seed * list.length) % list.length];
}
