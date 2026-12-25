/**
 * 作品集集合入口配置（Multi-Site Portfolio Hub）
 * --------------------------------------------------
 * 以后每完成一个新的独立专题网站，只需在 `projects` 数组中追加一条对象，
 * 本站（https://liuzkk1219-ctrl.github.io/）会自动更新画廊视图、目录视图、
 * 标签筛选与 ⌘K 全局搜索，无需修改任何页面代码。
 */
window.HUB_CONFIG = {
  author: {
    monogram: "柳",
    name: "柳志锟",
    enName: "LIU ZHIKUN",
    role: "风景园林 · 空间与社会研究",
    discipline: "LANDSCAPE ARCHITECTURE & URBAN SOCIOLOGY",
    school: "厦门大学嘉庚学院 · 风景园林",
    id: "LSA23007",
    statement: "关注城市日常边缘、平台劳动与公共空间治理，以田野调查、交互式制图与轻干预景观，持续记录并回应真实的空间边界议题。"
  },
  projects: [
    {
      id: "shuziyuan-01",
      folio: "01",
      year: "2026",
      category: "田野档案",
      title: "数字园 · 隐形边界",
      subtitle: "当校园治理遇上算法里的外卖骑手——主楼群 5 号楼北侧 2 公顷林地的软边界研究、3D 折纸校园地图与三方博弈推演。",
      location: "厦门大学漳州校区 · 2 公顷林地",
      cover: "./assets/cover-01.jpg",
      tags: ["社会学田野", "校园软边界", "交互式制图"],
      url: "https://liuzkk1219-ctrl.github.io/shuziyuan-boundary-archive/"
    }
  ]
};
