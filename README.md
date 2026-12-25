# 柳志锟 · 设计作品集集合入口

个人多站点设计作品集独立根域名入口：**https://liuzkk1219-ctrl.github.io/**

## 如何收录新的独立专题网站

打开 `data/projects.config.js`，在 `projects` 数组中追加一条配置对象即可，无需修改 HTML/CSS/JS：

```js
{
  id: "project-02",
  folio: "02",
  year: "2026",
  category: "空间研究",
  title: "新专题标题",
  subtitle: "一句话说明研究议题与方法。",
  location: "研究地点",
  cover: "./assets/cover-02.jpg",
  tags: ["标签一", "标签二"],
  url: "https://liuzkk1219-ctrl.github.io/your-new-repo/"
}
```
