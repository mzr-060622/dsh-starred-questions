# Starred questions / 星标问题

Mark important questions in DSH chat with a colored star, then jump back to them from the session header. / 在 DSH 对话中给关键问题打上彩色星标，并从会话标题栏一键跳回原问题。

## Install / 安装

1. Open **Plugins** in DSH and enable **Custom plugin indexes** under **Experimental plugins**. / 在 DSH 打开「插件」，在「实验性插件」下启用「自定义插件索引」。
2. Open **Discover**, choose **Add index source**, and add: / 打开「发现」，选择「添加索引源」，填入：

   `https://raw.githubusercontent.com/mzr-060622/dsh-starred-questions/main/index.json`

3. Find **Starred questions** and choose **Install**. / 搜索「星标问题」，点击安装。

## English

- Hover a question to reveal the action row below its bubble, then click the star button.
- Pick one of five markers: **Important**, **Question**, **Urgent**, **Resolved**, or **Later**.
- Starred questions keep their action row visible and show the chosen color.
- Click the star button in the session header to open the starred-questions list. The most recently starred questions appear first. Choose an entry to scroll back to that question and move focus there; the target briefly gets a focus outline.
- Change the marker from the question's star picker, or remove it there.
- Stars are stored per session in DSH's local storage domain and persist across restarts. They are not added to the model request and are not synchronized across devices.
- Jumping loads older history when needed. It requires the Chat view to be active, and a question that was removed from the session history cannot be located.

## 中文

- 把鼠标移到问题气泡下方的操作栏，点击星号按钮。
- 可选标记：**重点**、**疑问**、**紧急**、**已解决**、**稍后**。
- 已加星标的问题会一直显示操作栏，并显示所选标记的颜色。
- 点击会话标题栏的星标按钮打开星标问题列表。列表按最近加星标的时间从新到旧排列。点击其中一条即可滚动回该问题并把焦点移到那里，目标会短暂显示聚焦描边。
- 可在星标选择面板里更换标记，或移除星标。
- 星标按会话保存在 DSH 本机存储中，重启后仍然可用；不会写入模型请求，也不会跨设备同步。
- 跳转时会在需要时加载更早的历史。需要当前处于 Chat 视图；如果问题已从会话历史中移除，则无法定位。

## License

MIT
