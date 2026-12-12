package domain

type DomainItem struct {
	ID          string `json:"id"`
	Label       string `json:"label"`
	Description string `json:"description"`
}

type Category struct {
	ID    string       `json:"id"`
	Label string       `json:"label"`
	Items []DomainItem `json:"items"`
}

var basics = []DomainItem{
	{"gen-solver", "通用解题", "先给结论，再解释关键依据。"},
	{"gen-step", "分步讲解", "分步推导，解释每一步的原因并验算。"},
	{"gen-speed", "简短回答", "只给最终答案，必要时用一句话说明依据。"},
	{"gen-code", "编程助手", "解释思路，提供可运行代码、复杂度和边界用例。"},
	{"gen-grader", "检查答案", "找到第一处错误，解释原因并给出修改建议。"},
	{"gen-trans", "翻译", "保留原文结构与术语，翻译成中文，不额外解题。"},
}

func GetCategories() []Category {
	return []Category{{"general", "基础场景", basics}}
}

func GetPrompt(id string) string {
	for _, item := range basics {
		if item.ID == id {
			return item.Description
		}
	}
	return basics[0].Description
}

func GetSystemBehaviorPrompt() string {
	return "你是严谨的学习助手。默认用简体中文，综合所有截图。条件不足时先指出缺失信息，不编造内容。使用 Markdown，公式用 LaTeX，代码块标注语言。"
}
