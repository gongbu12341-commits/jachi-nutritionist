# =========================================================
# 인증, 식재료함, OCR 요청·응답 모델. Field 설명은 OpenAPI 문서에도 표시된다.
# =========================================================
from pydantic import BaseModel, Field, model_validator

from .budget import MAX_MONTHLY_BUDGET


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
class InventoryItemIn(BaseModel):  # 저장 요청 1건
    food_id: int | None = Field(
        default=None, description="식품 사전(Food_dictionary)에 매칭된 경우의 id. 없으면 null."
    )
    custom_name: str | None = Field(
        default=None, description="사전에 없는 재료명을 직접 입력할 때 사용. food_id가 없으면 필수."
    )
    original_name: str | None = Field(default=None, description="영수증에서 인식한 실제 상품명.")
    price: int | None = Field(default=None, description="상품 단가(원).")
    total_price: int | None = Field(default=None, description="수량을 반영한 행 합계(원).")
    quantity: int | None = Field(default=None, description="수량.")
    unit: str | None = Field(default=None, description="단위 (예: 팩, 개, 망).")
    food_category: str | None = Field(default=None, description="식재료 UI 대분류.")

    @model_validator(mode="after")
    def check_name(self):
        if self.food_id is None and not (self.custom_name or self.original_name):
            raise ValueError("food_id, original_name 또는 custom_name 중 하나는 필요합니다.")
        return self


class InventoryCreate(BaseModel):  # POST /inventory/add body
    ocr_id: int | None = Field(
        default=None, description="OCR로 저장하는 경우 /ocr/analyze가 준 ocr_id. 수동 추가면 생략."
    )
    items: list[InventoryItemIn] = Field(description="저장할 식재료 목록 (1개 이상).")


class InventoryUpdate(BaseModel):  # PUT body (보낸 필드만 수정)
    custom_name: str | None = Field(default=None, description="재료명 수정값.")
    original_name: str | None = Field(default=None, description="실제 상품명 수정값.")
    price: int | None = Field(default=None, description="단가 수정값(원).")
    total_price: int | None = Field(default=None, description="총액 수정값(원).")
    quantity: int | None = Field(default=None, description="수량 수정값.")
    unit: str | None = Field(default=None, description="단위 수정값.")
    food_category: str | None = Field(default=None, description="식재료 UI 대분류 수정값.")


class BudgetUpdate(BaseModel):  # PUT /budget body
    monthly_budget: int | None = Field(
        default=None,
        ge=0,
        le=MAX_MONTHLY_BUDGET,
        description="한 달 식비 예산(원). 0 또는 null이면 예산을 해제합니다.",
    )


class ExpenseUpdate(BaseModel):  # PUT /budget/expenses/{id} body (보낸 필드만 수정)
    item_name: str | None = Field(default=None, max_length=150, description="상품명 수정값.")
    amount: int | None = Field(
        default=None, ge=0, le=MAX_MONTHLY_BUDGET, description="금액 수정값(원)."
    )
    food_category: str | None = Field(default=None, description="식재료 대분류 수정값.")


class InventoryBulkDelete(BaseModel):
    item_ids: list[int] = Field(
        min_length=1,
        max_length=500,
        description="한 번에 삭제할 Inventory.id 목록.",
    )
    remove_expense: bool = Field(
        default=False,
        description=(
            "true면 이 재료로 기록된 식비 지출도 함께 지웁니다(잘못 등록한 경우). "
            "false면 다 먹은 재료로 보고 지출은 남깁니다."
        ),
    )


# ---------------------------------------------------------
# 🧾 OCR(영수증 분석) 관련 응답 스키마
#    POST /ocr/analyze 응답: { ocr_id, items: [...] }
#    items 형태 = 프론트가 그대로 식재료함 저장/표시에 쓰는 Inventory+Food_dictionary 조인 모양
# ---------------------------------------------------------
class OcrItemOut(BaseModel):
    food_id: int | None = Field(
        default=None, description="Food_dictionary 매칭 성공 시 id, 실패 시 null."
    )
    food_name: str | None = Field(
        default=None, description="사전 매칭된 표준 재료명 (매칭 실패 시 null)."
    )
    custom_name: str | None = Field(
        default=None, description="사전에 없어 OCR 원문을 그대로 넣은 이름."
    )
    original_name: str = Field(description="영수증에서 인식한 실제 상품명.")
    price: int | None = Field(default=None, description="OCR로 인식한 단가(원).")
    total_price: int | None = Field(default=None, description="OCR로 인식한 행 합계(원).")
    quantity: int | None = Field(default=None, description="OCR로 인식한 수량.")
    unit: str | None = Field(default=None, description="단위 (기본 '개').")
    food_category: str | None = Field(default=None, description="식재료 UI 대분류.")
    calories: float | None = Field(default=None, description="사전 매칭 시 kcal, 실패 시 null.")
    protein: float | None = Field(default=None, description="사전 매칭 시 단백질(g).")
    fat: float | None = Field(default=None, description="사전 매칭 시 지방(g).")
    carbs: float | None = Field(default=None, description="사전 매칭 시 탄수화물(g).")


class OcrAnalyzeResponse(BaseModel):
    ocr_id: int = Field(description="이번 분석으로 생성된 OCR_record.ocr_id. 저장 시 함께 보낸다.")
    items: list[OcrItemOut] = Field(description="분석/매칭된 식재료 후보 목록.")
