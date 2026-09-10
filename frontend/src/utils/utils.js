// 💡 공용 유틸 함수 모음

// DB의 created_at (ISO 문자열 또는 DATETIME)을 "10분 전", "04.14" 형태로 변환합니다.
// 기존 UI가 date 필드에 "10분 전" 같은 문자열을 하드코딩했던 것을 대체합니다.
export const formatRelativeTime = (dateString) => {
  if (!dateString) return '';

  const date = new Date(dateString);
  if (isNaN(date.getTime())) return dateString; // 파싱 실패 시 원본 그대로

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / (1000 * 60));

  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;

  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}일 전`;

  // 일주일이 넘으면 "04.14" 형식
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${mm}.${dd}`;
};

// Inventory 항목의 표시 이름: 사전 매칭(food_name)이 있으면 그것을, 없으면 custom_name을 사용
// (스키마: food_id 매칭 실패 시 custom_name에 직접 입력)
export const getInventoryItemName = (item) =>
  item.custom_name || item.food_name || '(이름 없음)';
