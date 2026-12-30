/**
 * K · 柳志锟 作品集配置（Multi-Site Portfolio Hub）
 * 后续新增作品只需在 projects 数组追加对象，无需改动页面结构。
 */
window.HUB_CONFIG = {
  author: {
    monogram: "K",
    name: "柳志锟",
    enName: "K · LIU ZHIKUN",
    wechat: "柳kk",
    school: "厦门大学嘉庚学院 · 风景园林",
    id: "LSA23007",
    location: "福建 · 厦门",
    coords: "24.37°N 118.04°E",
    ethos: ["眼里有人", "脚下有土地", "心中有社会"],
    statement: "风景园林在读，以场地调研为起点，用空间图纸与数字界面记录公共生活。",
    keywords: ["画图", "调研", "做网页"]
  },
  projects: [
    {
      id: "shuziyuan-01",
      folio: "01",
      year: "2026",
      category: "景观 · 田野档案",
      title: "林间驿 · 数字园",
      subtitle: "封闭式校园边界上的骑手中转与林地更新。",
      location: "厦门 · 2 公顷林地",
      cover: "./assets/cover-01.jpg",
      tags: ["田野调研", "软边界", "A1 图纸"],
      url: "https://liuzkk1219-ctrl.github.io/shuziyuan-boundary-archive/",
      drawings: [
        {
          id: "board-01",
          index: "01",
          title: "林间驿｜设计说明、场地分析、总平面与分层轴测",
          spec: "A1 竖版 · 01/02",
          caption: "场地分析、人群分析、总平面图与分层轴测图。",
          preview: "./assets/drawings/shuziyuan-01/board-01-preview.webp",
          hd: "./assets/drawings/shuziyuan-01/board-01-hd.webp",
          width: 3400,
          height: 4814
        },
        {
          id: "board-02",
          index: "02",
          title: "林间驿｜空间场景、节点详图、林缘剖面与运营试行",
          spec: "A1 竖版 · 02/02",
          caption: "空间意向、交接雨棚与雨水花园详图、林缘长剖面。",
          preview: "./assets/drawings/shuziyuan-01/board-02-preview.webp",
          hd: "./assets/drawings/shuziyuan-01/board-02-hd.webp",
          width: 3400,
          height: 4814
        }
      ]
    },
    {
      id: "xiangshan-park-for-one",
      folio: "02",
      year: "2026",
      category: "景观 · 滨水设计",
      title: "一席之地 · 香山湿地公园",
      subtitle: "从一个人的停留出发，让人与人、人与水之间的距离可以自主选择。",
      location: "漳州 · 香山湿地公园",
      cover: "https://liuzkk1219-ctrl.github.io/xiangshan-park-for-one/assets/images/hero-aerial.webp",
      coverLabel: "设计鸟瞰",
      tags: ["滨水景观", "距离的自由", "交互展厅"],
      url: "https://liuzkk1219-ctrl.github.io/xiangshan-park-for-one/",
      drawings: []
    }
  ]
};
