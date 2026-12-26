/**
 * 作品集集合入口配置（Multi-Site Portfolio Hub）
 * --------------------------------------------------
 * 集中维护：作者自我介绍、设计理念、核心能力矩阵与多项目列表。
 * 后续新增作品或更新个人简介，只需修改此文件，无需改动页面结构。
 */
window.HUB_CONFIG = {
  author: {
    monogram: "K",
    name: "柳志锟",
    enName: "K · LIU ZHIKUN",
    role: "风景园林 · 空间研究 · 交互叙事",
    discipline: "LANDSCAPE · SPATIAL RESEARCH · INTERACTIVE ARCHIVE",
    school: "厦门大学嘉庚学院 · 风景园林",
    id: "LSA23007",
    location: "福建 · 厦门 / 漳州",
    availability: "开放交流 · 作品评图 / 设计合作 / 实习机会",
    statement: "关注城市日常边缘与公共空间治理，以社会学田野调查、轻干预景观设计与交互式数字档案，回应真实世界的边界议题。",
    shortBio: "柳志锟（K），厦门大学嘉庚学院风景园林专业。擅长从真实社会现象切入空间设计，结合田野调研、生态轻干预景观与交互式网页叙事，将复杂的场地矛盾转化为清晰可感的设计提案。",
    principles: [
      {
        id: "grayzone",
        num: "01",
        title: "先看见真实灰区，再谈空间形式",
        en: "OBSERVE THE UNSEEN",
        desc: "不凭空预设场地问题。通过长期田野观察、访谈与行为制图，先纠偏“想象中的痛点”，让设计从真实日常摩擦中生长出来。",
        tags: ["田野踏勘", "行为制图", "实证文献"]
      },
      {
        id: "softborder",
        num: "02",
        title: "用轻干预“软边界”化解硬对立",
        en: "SOFT-BORDER INTERVENTION",
        desc: "拒绝大拆大建与高维护景观。以低造价、可逆转的微空间设施与生态基底保护，在管理安全、劳动体面与自然栖息之间寻找平衡。",
        tags: ["低造价可逆", "雨水花园", "边界公约"]
      },
      {
        id: "narrative",
        num: "03",
        title: "以数字交互延展图纸的公共表达",
        en: "SPATIAL × DIGITAL CRAFT",
        desc: "图纸不止于静态展板。结合交互地图、动态图解与独立专题网站，让评委、师生与公众都能直观参与、检验并共同完善方案。",
        tags: ["A1 展板叙事", "交互地图", "独立专题站"]
      }
    ],
    capabilities: [
      {
        num: "01",
        title: "社会学田野与问题定义",
        desc: "现场行为测绘、三方深度访谈与实证资料建档，把模糊现象提炼为可落地的设计命题。",
        actionLabel: "查看调研档案",
        href: "https://liuzkk1219-ctrl.github.io/shuziyuan-boundary-archive/#fieldlog"
      },
      {
        num: "02",
        title: "轻干预景观与生态修复",
        desc: "兼顾工程红线、雨水滞蓄与低干扰鸟类生境，以克制材料与清晰分区激活消极林地。",
        actionLabel: "浏览研究总览",
        href: "https://liuzkk1219-ctrl.github.io/shuziyuan-boundary-archive/"
      },
      {
        num: "03",
        title: "建筑制图与 A1 展板叙事",
        desc: "总平面、分层轴测、节点详图与长剖面系统化表达，兼顾远观构成感与近看精度。",
        actionLabel: "打开 A1 图纸画廊",
        href: "./gallery.html?project=shuziyuan-01"
      },
      {
        num: "04",
        title: "交互网页与数字制图表达",
        desc: "独立构建极简专题网站、自由标点画线调研工具与互动问卷，拓展景观设计的传播半径。",
        actionLabel: "体验互动问卷",
        href: "https://liuzkk1219-ctrl.github.io/shuziyuan-boundary-archive/#interactive"
      }
    ]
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
