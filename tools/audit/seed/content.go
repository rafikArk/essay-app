package main

// The text of the fixture. Do not change it. The "before" and "after" audits must show the same words.

const (
	enTitle = "How cities keep their cool: shade, water, and the price of asphalt"
	enTopic = "Which changes to a street lower summer heat at the lowest cost?"
	arTitle = "كيف تحافظ المدن على برودتها: الظل والماء وثمن الأسفلت"
	arTopic = "ما التغييرات التي تخفض حرارة الشارع في الصيف بأقل كلفة؟"
)

// Markup in the text: **bold**, *italic*, ==highlight==, ~~strike~~, [text](address),
// {{foreign term}}, and ^[footnote].
var enLead = []string{
	"A city street in August stores heat all day and gives it back all night. Planners call this effect the **urban heat island**, and Arabic sources name it {{الجزيرة الحرارية}}.^[The term covers both surface temperature and air temperature. They do not peak at the same hour.]",
	"This essay compares three cheap changes: more shade, open water, and lighter surfaces. The evidence comes from [a public street survey](https://example.org/heat-survey) and from ==twelve summers of station records==.^[Stations moved twice in this period. I removed the two years around each move.]",
}

var enBody = []string{
	"Shade is the oldest answer. A mature plane tree cools the ground under it by several degrees, because it stops the sun before the sun reaches the stone. A young tree does *almost nothing* for ten years, so a plan must count the years and not only the trees.",
	"Water works in a different way. It takes heat from the air when it evaporates, but the effect stays close to the edge. A canal of twenty metres changes the two streets beside it and leaves the fourth street as hot as before. In old Cairo the {{ملقف}} caught the north wind and moved it into the house.",
	"Surfaces are the quiet part of the story. Dark asphalt absorbs most of the light that falls on it. A lighter mix reflects more, yet it also throws glare at people who walk, and the ~~first~~ second trial reported complaints from shop owners on the south side.",
	"Cost decides what a district does first. A shelter at a bus stop is cheap, fast, and easy to see, while a row of trees needs soil, pipes, and a person who returns every week. The survey of 2024 asked 1,850 residents which one they wanted, and most of them chose trees.",
	"The records do not support every claim. Two neighbourhoods planted the same species in the same year, and only one became cooler. The difference was irrigation: the cooler one reused grey water from the public baths, and the other one let the soil dry in July.",
}

var arLead = []string{
	"يختزن شارع المدينة الحرارة طوال النهار في شهر أغسطس ثم يعيدها طوال الليل. ويسمي المخططون هذه الظاهرة **الجزيرة الحرارية الحضرية**، وتسمى في المصادر الإنجليزية {{urban heat island}}.^[يشمل المصطلح حرارة السطح وحرارة الهواء معا، ولا تبلغان الذروة في الساعة نفسها.]",
	"يقارن هذا المقال بين ثلاثة تغييرات رخيصة: الظل، والماء المكشوف، والأسطح الفاتحة. وتأتي الأدلة من [مسح عام للشوارع](https://example.org/heat-survey) ومن ==سجلات اثني عشر صيفا==.^[انتقلت محطات الرصد مرتين في هذه المدة، فحذفت السنتين المحيطتين بكل انتقال.]",
}

var arBody = []string{
	"الظل أقدم الحلول. فالشجرة الكبيرة تبرد الأرض تحتها عدة درجات، لأنها توقف الشمس قبل أن تصل إلى الحجر. أما الشجرة الصغيرة فلا تفعل *شيئا يذكر* مدة عشر سنوات، ولذلك يجب أن تحسب الخطة السنوات لا الأشجار وحدها.",
	"يعمل الماء بطريقة مختلفة، إذ يسحب الحرارة من الهواء حين يتبخر، لكن أثره يبقى قريبا من الحافة. فقناة عرضها عشرون مترا تغير الشارعين المجاورين وتترك الشارع الرابع حارا كما كان. وكان {{malqaf}} في القاهرة القديمة يلتقط ريح الشمال ويدخلها إلى البيت.",
	"الأسطح هي الجزء الهادئ من القصة. يمتص الأسفلت الداكن معظم الضوء الذي يسقط عليه. ويعكس الخليط الفاتح ضوءا أكثر، لكنه يزعج المشاة بالوهج، وقد سجلت التجربة ~~الأولى~~ الثانية شكاوى من أصحاب المتاجر في الجانب الجنوبي.",
	"تحدد الكلفة ما يبدأ به الحي. فمظلة محطة الحافلات رخيصة وسريعة وظاهرة للناس، أما صف الأشجار فيحتاج إلى تربة وأنابيب وعامل يعود كل أسبوع. سأل مسح عام 2024 ما مجموعه 1,850 من السكان عما يريدون، فاختار أكثرهم الأشجار.",
	"لا تؤيد السجلات كل ادعاء. فقد زرع حيان النوع نفسه في السنة نفسها، ولم يبرد إلا أحدهما. وكان الفرق في الري: أعاد الحي الأبرد استعمال مياه الحمامات العامة، وترك الحي الآخر التربة تجف في يوليو.",
}

type outline struct {
	h1, h2, h3, quoteIntro, quote string
	bullets, numbers, tasks       []string
}

var outlines = map[string]outline{
	"en": {
		h1: "What the records show", h2: "Three changes a district can make", h3: "Order of work",
		quoteIntro: "An older handbook for builders says it in one line:",
		quote:      "الظل أولا، ثم الماء، ثم الحجر الأبيض.",
		bullets:    []string{"Shade from trees and from cloth awnings", "Open water near the streets that people use most", "Lighter paving where glare does not reach shop windows"},
		numbers:    []string{"Measure the surface at noon and at midnight", "Plant before the second summer", "Check the soil every week in July"},
		tasks:      []string{"Collect the station records", "Draw the map of shaded walks", "Ask two shop owners about glare"},
	},
	"ar": {
		h1: "ما تظهره السجلات", h2: "ثلاثة تغييرات يستطيع الحي تنفيذها", h3: "ترتيب العمل",
		quoteIntro: "ويلخص دليل قديم للبنائين الأمر في سطر واحد:",
		quote:      "Shade first, then water, then white stone.",
		bullets:    []string{"ظل الأشجار والمظلات القماشية", "ماء مكشوف قرب الشوارع الأكثر استعمالا", "رصف فاتح حيث لا يصل الوهج إلى واجهات المتاجر"},
		numbers:    []string{"قياس حرارة السطح ظهرا وعند منتصف الليل", "الزراعة قبل الصيف الثاني", "فحص التربة كل أسبوع في يوليو"},
		tasks:      []string{"جمع سجلات محطات الرصد", "رسم خريطة الممرات المظللة", "سؤال اثنين من أصحاب المتاجر عن الوهج"},
	},
}

// The outline of the long essay: 10 items in 3 levels, with section colors (002 TA042).
type item struct {
	level       int
	color, text string
}

var items = map[string][]item{
	"en": {
		{1, "red", "Shade lowers the heat first"}, {2, "", "Old trees beat young trees"},
		{3, "", "Roots need open soil"}, {2, "", "Awnings work in one day"},
		{1, "blue", "Water cools the edge"}, {2, "", "Fountains lose water fast"},
		{1, "green", "Pale surfaces absorb less"}, {2, "", "Glare hurts the shops"},
		{1, "", "Cost sets the order"}, {1, "gray", "What the records cannot show"},
	},
	"ar": {
		{1, "red", "الظل يخفض الحرارة أولا"}, {2, "", "الأشجار القديمة أفضل من الصغيرة"},
		{3, "", "الجذور تحتاج إلى تربة مكشوفة"}, {2, "", "المظلات تعمل في يوم واحد"},
		{1, "blue", "الماء يبرد الحواف"}, {2, "", "النوافير تفقد الماء سريعا"},
		{1, "green", "الأسطح الفاتحة تمتص أقل"}, {2, "", "الوهج يضر المتاجر"},
		{1, "", "الكلفة تحدد الترتيب"}, {1, "gray", "ما لا تظهره السجلات"},
	},
}

type group struct {
	key, parent, name, color, icon string
}

var groups = []group{
	{"research", "", "Research", "red", "book"},
	{"heat", "research", "Urban heat", "teal", "globe"},
	{"class", "", "مقالات الفصل", "blue", "graduation"},
	{"drafts", "class", "مسودات Drafts 2026", "purple", "pen"},
	{"long", "", "Spring seminar ندوة الربيع: readings, notes, and replies to the panel", "yellow", "flag"},
	{"empty", "", "Ideas for later", "gray", "lightbulb"},
}

type essay struct {
	lang, group, title, first string
	starred, trashed          bool
	target                    int // the word target; 0 gives none
}

// The short essays. The list shows the last one at the top.
var essays = []essay{
	{lang: "en", title: "Old notes on public fountains", first: "Fountains once marked the places where people stopped.", trashed: true},
	{lang: "ar", title: "مسودة قديمة عن النوافير", first: "كانت النوافير تحدد الأماكن التي يتوقف فيها الناس.", trashed: true},
	{lang: "en", title: "", first: "A line with no title yet, written on the bus.", group: "research"},
	{lang: "ar", title: "لماذا نقرأ الشعر القديم؟", first: "نقرأ الشعر القديم لأنه يحفظ أصوات الناس.", group: "class"},
	{lang: "en", title: "The library as a public room", first: "A library is the last room in a town that asks for no ticket.", group: "research", starred: true},
	{lang: "ar", title: "أثر Wikipedia في كتابة الطلاب", first: "يبدأ كثير من الطلاب بحثهم من Wikipedia ثم يتوقفون عندها.", group: "drafts"},
	{lang: "en", title: "Why the word صبر does not mean patience only", first: "Translators often give one English word for صبر, and lose half of it.", group: "long", starred: true},
	{lang: "en", title: "A very long essay title that goes past the edge of the list so that the ellipsis must cut it", first: "Long titles happen when the writer is still thinking.", group: "heat"},
	{lang: "ar", title: "المدينة والمشاة", first: "المدينة التي لا تمشي فيها لا تعرفها.", group: "heat", starred: true},
	{lang: "en", title: "Night buses", first: "The night bus carries the people who keep the city alive.", group: ""},
}
