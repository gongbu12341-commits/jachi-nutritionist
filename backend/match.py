import json

# ── mock DB (ingredients 테이블 대체) ────────────────────
# 실제로는 여기가 DB SELECT 결과가 됨
with open("ingredients_data.json", encoding="utf-8") as f:
    INGREDIENTS = json.load(f)

def search(keyword):
    return [x for x in INGREDIENTS if keyword in x["name"]]

def match_one(raw):
    hits = search(raw)

    if not hits:
        print(f"  ✗ '{raw}' → 매칭 실패")
        return None
    print(f"  ✓ '{raw}' → {hits[0]['name']}")
    return hits[0]

def main():
    print("=== 영수증 항목 입력 (한 줄에 하나, 끝내려면 빈 줄 엔터) ===")
    matched = []
    fail_count = 0
    while True:
        raw = input("항목: ").strip()
        if not raw:
            break
        result = match_one(raw)
        if result:
            matched.append(result)
        else:
            fail_count += 1

    # ── 매칭된 항목 나열 ─────────────────────────────
    print("\n=== 매칭된 항목 ===")
    for m in matched:
        print(f"- {m['name']}: {m['calorie']}kcal / 탄{m['carb']} 단{m['protein']} 지{m['fat']}")

    print(f"\n성공 {len(matched)}건 | 실패 {fail_count}건")

if __name__ == "__main__":
    main()
