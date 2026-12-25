/**
 * 作品集集合入口配置（Multi-Site Portfolio Hub）
 * --------------------------------------------------
 * 每个项目支持：
 * - `url`: 独立专题网站地址
 * - `drawings`: 完整设计图纸列表（每张支持 preview 秒开图 + hd 超清放大图），
 *   系统会自动为该项目生成独立的「设计图纸画廊」入口：./gallery.html?project=<id>
 */
window.HUB_CONFIG = {
  author: {
    monogram: "K",
    name: "柳志锟",
    enName: "K · LIU ZHIKUN",
    role: "空间 · 景观 · 社会研究",
    discipline: "LANDSCAPE & SPATIAL RESEARCH",
    school: "厦门大学嘉庚学院 · 风景园林",
    id: "LSA23007",
    statement: "关注城市日常边缘与公共空间治理，以田野调查、交互制图与轻干预景观，回应真实的边界议题。"
  },
  projects: [
    {
      id: "shuziyuan-01",
      folio: "01",
      year: "2026",
      category: "景观设计 · 田野档案",
      title: "林间驿 · 数字园",
      subtitle: "封闭式校园边界上的骑手中转与林地更新。",
      location: "厦门 · 2 公顷林地",
      cover: "./assets/cover-01.jpg",
      tags: ["社会学田野", "校园软边界", "A1 图纸"],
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
    }
  ]
};
