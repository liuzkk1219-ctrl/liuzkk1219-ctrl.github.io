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
      category: "田野档案 · 景观设计",
      title: "林间驿 · 数字园隐形边界",
      subtitle: "封闭式校园边界上的骑手中转与林地更新——主楼群 5 号楼北侧 2 公顷林地的社会学田野档案、3D 折纸地图与完整 A1 景观设计图纸。",
      location: "厦门大学漳州校区 · 2 公顷林地",
      cover: "./assets/cover-01.jpg",
      tags: ["社会学田野", "校园软边界", "A1 完整图纸", "交互式制图"],
      url: "https://liuzkk1219-ctrl.github.io/shuziyuan-boundary-archive/",
      drawings: [
        {
          id: "board-01",
          index: "01",
          title: "林间驿｜设计说明、场地分析、总平面与分层轴测",
          spec: "A1 竖版 · 594×841mm · 01/02",
          caption: "包含 01 设计说明、02 场地分析、03 人群分析、04 场地调研、05 总平面图与 06 分层轴测图。",
          preview: "./assets/drawings/shuziyuan-01/board-01-preview.webp",
          hd: "./assets/drawings/shuziyuan-01/board-01-hd.webp",
          width: 3400,
          height: 4814
        },
        {
          id: "board-02",
          index: "02",
          title: "林间驿｜空间场景、节点详图、林缘剖面与运营试行",
          spec: "A1 竖版 · 594×841mm · 02/02",
          caption: "包含 01–05 空间场景渲染、07 交接雨棚/林缘观鸟屏/雨水花园详图、林缘长剖面与 08 运营试行机制。",
          preview: "./assets/drawings/shuziyuan-01/board-02-preview.webp",
          hd: "./assets/drawings/shuziyuan-01/board-02-hd.webp",
          width: 3400,
          height: 4814
        }
      ]
    }
  ]
};
