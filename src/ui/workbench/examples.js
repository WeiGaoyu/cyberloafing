// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Wei Gaoyu. Source: https://github.com/WeiGaoyu/cyberloafing
const sample = {
  en: {
    doc: [
      'Saturday at the pier',
      'Field notes · Riverside walk',
      'The tide was still low when we reached the steps. Three small boats rested against the wall. On the water, the first patch of sunlight slowly drifted downstream.',
      'For the next visit',
      'Bring the folding ruler and record the water level at the same steps.',
      'Sketch the boats from the bridge before the noon ferry arrives.',
    ],
    table: [
      ['Item', 'Quantity', 'Unit price', 'Amount'],
      ['Sketch pads', '3', '12'],
      ['Ferry tickets', '4', '8'],
      ['Lunch supplies', '2', '18'],
      ['Total'],
    ],
    slide: [
      'A morning at the pier',
      'Field journal  /  December',
      'Next visit',
      'Return at low tide. Compare the new waterline with the first pencil marks.',
    ],
    code: '// A small field notebook for the river walk.\n',
    note: '# Field journal\n\nRecord a time, a location and one observation for each stop.\n',
  },
  zh: {
    doc: [
      '周六的码头',
      '田野笔记 · 河岸散步',
      '我们走到台阶边时，潮水还很低。三条小船靠着石壁，水面上的第一片阳光正慢慢往下游漂去。',
      '下次来访',
      '带上折尺，在同一段台阶记录水位。',
      '在午间渡船抵达前，从桥上速写船只。',
    ],
    table: [
      ['项目', '数量', '单价', '金额'],
      ['速写本', '3', '12'],
      ['船票', '4', '8'],
      ['午餐食材', '2', '18'],
      ['合计'],
    ],
    slide: [
      '码头的清晨',
      '河岸手记  /  十二月',
      '下次来访',
      '等低潮时回来，把这次的水线与最早留下的铅笔记号对照。',
    ],
    code: '// 一份简单的河岸散步观察记录。\n',
    note: '# 田野手记\n\n每到一站，写下时间、地点和一个观察。\n',
  },
};
export function example(lang) {
  return sample[lang === 'zh-CN' ? 'zh' : 'en'];
}
