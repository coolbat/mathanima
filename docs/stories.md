# 公式剧本与原创图案

## 剧本结构

勾选「公式剧本 → 生成讲解视频」后，2D 画面按视频的真实时间（不受播放速度影响）分四段：

| 时段 | 画面 | 字幕 |
| --- | --- | --- |
| 0–42% | 图案从第一个点、第一根线开始长出，前几步有白色辅助线标出规则 | 一句话规则（hook） |
| 50–80% | 一个参数缓慢改到别的值再改回来，顶部公式里的数字同步变化 | 改了什么、看到什么 |
| 80–100% | 完整图案 | 来历 + 一个留给评论区的问题 |

顶部始终显示规则公式与实时数字；所有文字都在 900 × 1400（按 720 × 1280 缩放为 x 60–660、y 173–1107）通用安全区内。字幕有中文和英文两套。剧本只在 2D 下播放，作品格式以可选字段 `story`、`captionLang` 保存，旧作品不受影响。

## 新增原创图案

三个图案均为本项目原创的画面构造，所依据的数学规则是公开的经典问题：

- **倍数圆环**（`times-circle`）：圆上 N 个点，第 k 个连向第 m·k mod N 个，m = 2 时连线包络出心脏线。0 号点放在底部，心形正立。
- **考拉兹海藻**（`collatz`）：2…2001 所有数的考拉兹路径合并成一棵以 1 为根的树，从 1 倒着走，偶数左转、奇数右转，每条边只画一次。
- **本轮星轨**（`epicycles`）：三个首尾相接的圆按 1 : a : b 的整数转速旋转，笔尖画出闭合曲线，同时画出三个圆和连杆。

种子盘（`seedhead`）原有公式就是 Vogel 模型，只增加了剧本所需的逐颗生长。

## 事实来源

剧本字幕中的事实及出处：

- 黄金角约 137.5°，种子位置 r = c√n、θ = n × 137.5°，由 Vogel 于 1979 年提出：[Wolfram MathWorld · Vogel Spiral](https://mathworld.wolfram.com/VogelSpiral.html)，[Prusinkiewicz & Lindenmayer, *The Algorithmic Beauty of Plants* 第 4 章](https://www.algorithmicbotany.org/papers/abop/abop-ch4.lowquality.pdf)。剧本把角度扫到 960/7° ≈ 137.14°，它是有理角（周期 21），种子排成 21 条直线；单元测试校验该角度。
- 倍数圆环 ×2 得到心脏线、×3 得到肾形线：[Wolfram Demonstrations · Modular Multiplication on a Circle](https://demonstrations.wolfram.com/ModularMultiplicationOnACircle/)。「cardioid」一名于 1741 年由 de Castillon 首次使用：[MacTutor · Cardioid](https://mathshistory.st-andrews.ac.uk/Curves/Cardioid/)。注意维基百科写作 Giovanni Salvemini（即 de Castillon 本名），字幕只写年份。
- 考拉兹猜想由 Lothar Collatz 于 1937 年提出：[New Scientist](https://www.newscientist.com/article/2139238-mathematics-has-a-bad-hair-day/)。偶左奇右的「珊瑚」画法来自 Edmund Harriss：[gist · Edmund Harriss visualisation](https://gist.github.com/barrysmyth/4e5ca8318a367a5aa3a4e48e2f9206f9)。27 需要 111 步、最高到 9232 由代码直接计算，测试校验 111 步。
- 本轮与傅里叶级数：足够多的本轮可以逼近任意光滑闭合曲线，这是傅里叶分析后来说明的：[Deferent and epicycle](https://en.wikipedia.org/wiki/Deferent_and_epicycle)。托勒密本人并未把本轮逐层叠加（[HSM Stack Exchange](https://hsm.stackexchange.com/questions/12456/has-anyone-explored-ptolemys-epicycles-as-an-early-form-of-fourier-analysis)），因此字幕只写「古代天文学的本轮」，不说托勒密发明了傅里叶级数。

## 本地检查

```sh
python3 -m http.server 8790 --bind 127.0.0.1
```

打开 `http://127.0.0.1:8790/test/story-preview.html` 查看四个剧本的关键帧和安全区对比（红色虚线为安全区）；可加 `?only=seedhead&lang=en&big=1&t=1,5,10` 等参数。
