# =========================================================
# 요청/응답 데이터 형태 정의 (이게 곧 /docs 자동 명세서가 된다)
#   - 인증(auth) 관련 스키마 + 식재료함(inventory) 관련 스키마를 한 파일로 통합.
#     (예전에는 scheemas.py / schemas.py 두 파일로 나뉘어 있어 혼동을 유발했음)
#   - Field(description=...) 로 각 항목 설명을 달면 Swagger에 그대로 표시된다.
# =========================================================
from pydantic import BaseModel, Field, model_validator


# ---------------------------------------------------------
# 🔐 인증(auth) 관련 스키마
# ---------------------------------------------------------
class SignupRequest(BaseModel):
    user_name: str
    user_email: str
    user_password: str


class LoginRequest(BaseModel):
    user_email: str
    user_password: str


class UserUpdateRequest(BaseModel):
    # 보낸 필드만 수정하므로 둘 다 선택값(None 허용)
    user_name: str | None = None
    user_email: str | None = None


class PasswordUpdateRequest(BaseModel):
    current_password: str
    new_password: str


# 비밀번호 찾기 요청 (이메일 + 닉네임으로 본인 확인)
class ResetPasswordRequest(BaseModel):
    user_email: str
    user_name: str


# ---------------------------------------------------------
# 🥕 식재료함(inventory) 관련 스키마
# ---------------------------------------------------------
class InventoryItemIn(BaseModel):        # 저장 요청 1건
    food_id: int | None = Field(
        default=None, description="식품 사전(Food_dictionary)에 매칭된 경우의 id. 없으면 null.")
    custom_name: str | None = Field(
        default=None, description="사전에 없는 재료명을 직접 입력할 때 사용. food_id가 없으면 필수.")
    price: int | None = Field(default=None, description="가격(원).")
    quantity: int | None = Field(default=None, description="수량.")
    unit: str | None = Field(default=None, description="단위 (예: 팩, 개, 망).")

    @model_validator(mode="after")
    def check_name(self):
        if self.food_id is None and not self.custom_name:
            raise ValueError("food_id 또는 custom_name 중 하나는 필요합니다.")
        return self


class InventoryCreate(BaseModel):        # POST /inventory/add body
    ocr_id: int | None = Field(
        default=None, description="OCR로 저장하는 경우 /ocr/analyze가 준 ocr_id. 수동 추가면 생략.")
    items: list[InventoryItemIn] = Field(description="저장할 식재료 목록 (1개 이상).")


class InventoryUpdate(BaseModel):        # PUT body (보낸 필드만 수정)
    custom_name: str | None = Field(default=None, description="재료명 수정값.")
    price: int | None = Field(default=None, description="가격 수정값(원).")
    quantity: int | None = Field(default=None, description="수량 수정값.")
    unit: str | None = Field(default=None, description="단위 수정값.")


# ---------------------------------------------------------
# 🧾 OCR(영수증 분석) 관련 응답 스키마
#    POST /ocr/analyze 응답: { ocr_id, items: [...] }
#    items 형태 = 프론트가 그대로 식재료함 저장/표시에 쓰는 Inventory+Food_dictionary 조인 모양
# ---------------------------------------------------------
class OcrItemOut(BaseModel):
    food_id: int | None = Field(default=None, description="Food_dictionary 매칭 성공 시 id, 실패 시 null.")
    food_name: str | None = Field(default=None, description="사전 매칭된 표준 재료명 (매칭 실패 시 null).")
    custom_name: str | None = Field(default=None, description="사전에 없어 OCR 원문을 그대로 넣은 이름.")
    price: int | None = Field(default=None, description="OCR로 인식한 가격(원).")
    quantity: int | None = Field(default=None, description="OCR로 인식한 수량.")
    unit: str | None = Field(default=None, description="단위 (기본 '개').")
    calories: float | None = Field(default=None, description="사전 매칭 시 kcal, 실패 시 null.")
    protein: float | None = Field(default=None, description="사전 매칭 시 단백질(g).")
    fat: float | None = Field(default=None, description="사전 매칭 시 지방(g).")
    carbs: float | None = Field(default=None, description="사전 매칭 시 탄수화물(g).")


class OcrAnalyzeResponse(BaseModel):
    ocr_id: int = Field(description="이번 분석으로 생성된 OCR_record.ocr_id. 저장 시 함께 보낸다.")
    items: list[OcrItemOut] = Field(description="분석/매칭된 식재료 후보 목록.")
