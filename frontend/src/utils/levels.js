// 회원 레벨 안내. 실제 계산은 백엔드(app/levels.py)가 하고, 여기서는 화면에 보여 줄 문구만 둔다.
// 경험치 규칙을 바꾸면 백엔드 상수와 이 파일을 함께 맞춘다.
export const LEVELS = [
  { level: 1, requiredExp: 0, title: '새싹 쌀알', description: '이제 막 싹을 틔운 자취 새내기' },
  { level: 2, requiredExp: 50, title: '견습 쌀알', description: '두건을 두르고 주방에 들어섰어요' },
  { level: 3, requiredExp: 150, title: '요리사 쌀알', description: '요리사 모자를 쓴 어엿한 요리사' },
  { level: 4, requiredExp: 400, title: '셰프 쌀알', description: '모두가 레시피를 참고하는 셰프' },
  { level: 5, requiredExp: 1000, title: '마스터 셰프', description: '자취 식탁의 전설' },
];

export const EXP_RULES = [
  { key: 'post_exp', label: '게시글 작성', amount: '글 1개당 +10' },
  { key: 'like_exp', label: '좋아요 받기', amount: '1개당 +2' },
  { key: 'rating_exp', label: '별점 받기', amount: '★5 +5 · ★4 +3' },
  { key: 'attendance_exp', label: '매일 출석', amount: '하루 1번 +5' },
];

export const getLevelTitle = (level) => LEVELS[(Number(level) || 1) - 1]?.title ?? LEVELS[0].title;
