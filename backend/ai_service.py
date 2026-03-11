import os
import json
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()

client = OpenAI(
    api_key=os.getenv("ARK_API_KEY"),
    base_url="https://ark.cn-beijing.volces.com/api/v3"
)
MODEL = os.getenv("ARK_MODEL", "doubao-pro-32k")


def _chat(prompt: str, max_tokens: int = 1024) -> str:
    response = client.chat.completions.create(
        model=MODEL,
        max_tokens=max_tokens,
        messages=[{"role": "user", "content": prompt}]
    )
    return response.choices[0].message.content.strip()


def _parse_json(text: str):
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]
    return json.loads(text.strip())


def generate_knowledge_card(content: str, source: str = "") -> dict:
    prompt = f"""分析以下内容，生成一张结构化知识卡片。

内容:
{content}

来源: {source if source else "未指定"}

只返回如下格式的合法JSON，不要有其他文字:
{{
  "title": "简洁标题（最多80字）",
  "summary": "2-3句话的摘要",
  "key_concepts": ["概念1", "概念2", "概念3"],
  "tags": ["标签1", "标签2", "标签3"],
  "question": "一个测试理解的好问题",
  "answer": "上述问题的答案"
}}"""

    text = _chat(prompt, max_tokens=1024)
    return _parse_json(text)


def find_connections(new_card: dict, existing_cards: list[dict]) -> list[dict]:
    if not existing_cards:
        return []

    existing_summary = "\n".join([
        f"ID: {c['id']}, 标题: {c['title']}, 标签: {c.get('tags', [])}"
        for c in existing_cards[:20]
    ])

    prompt = f"""给定这张新知识卡片:
标题: {new_card['title']}
标签: {new_card.get('tags', [])}
摘要: {new_card['summary']}

以及以下已有卡片:
{existing_summary}

找出与新卡片有实质性关联的已有卡片。只返回合法JSON数组，不要有其他文字:
[{{"id": "卡片id", "relation": "简短关系描述", "strength": 0.8}}]

只包含真正有概念关联的卡片（strength > 0.5），无关联则返回 []"""

    text = _chat(prompt, max_tokens=512)
    try:
        connections = _parse_json(text)
        return [c for c in connections if isinstance(c, dict) and "id" in c]
    except Exception:
        return []


def query_knowledge_base(question: str, context_cards: list[dict]) -> str:
    if not context_cards:
        return "知识库暂无相关内容，请先添加一些知识卡片。"

    context = "\n\n---\n\n".join([
        f"**{c['title']}**\n{c['summary']}\n\n内容: {c['content'][:500]}"
        for c in context_cards
    ])

    prompt = f"""你是用户的个人知识助手。基于以下用户积累的知识内容回答问题。

知识库内容:
{context}

用户问题: {question}

请基于上述知识内容给出回答。如果知识库中的内容不足以完整回答，请说明哪些部分是基于知识库，哪些是一般性知识。"""

    return _chat(prompt, max_tokens=2048)


def generate_review_question(card: dict) -> dict:
    prompt = f"""基于以下知识卡片，生成一道复习题。

标题: {card['title']}
内容: {card['content']}
摘要: {card['summary']}

只返回合法JSON，不要有其他文字:
{{
  "question": "一道侧重应用场景的题目（不只是简单回忆）",
  "hint": "一个不泄露答案的提示",
  "answer": "全面的答案"
}}"""

    text = _chat(prompt, max_tokens=512)
    return _parse_json(text)
