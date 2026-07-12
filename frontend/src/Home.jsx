import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Refrigerator, Receipt, Pencil, Trash2, Check, X, PieChart, Flame } from 'lucide-react';

import UploadCard from './UploadCard';
import PopularPosts from './PopularPosts';
import { getInventoryItemName } from './utils';

const Home = () => {
  const navigate = useNavigate();

  // 💡 스키마 변경: 식재료 항목 = Inventory + Food_dictionary 조인 형태
  //    { food_id, food_name, custom_name, price, quantity, unit, calories, protein, fat, carbs }
  const [myIngredients, setMyIngredients] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [editItem, setEditItem] = useState({ name: '', price: '', calories: 0 });

  const handleSaveIngredients = (newItems) => {
    setMyIngredients((prevIngredients) => [...prevIngredients, ...newItems]);
  };

  const handleDelete = (indexToDelete) => {
    setMyIngredients((prev) => prev.filter((_, index) => index !== indexToDelete));
  };

  const handleEditStart = (index, item) => {
    setEditingIndex(index);
    setEditItem({
      name: getInventoryItemName(item),
      price: item.price ?? '',
      calories: item.calories ?? 0,
    });
  };

  const handleEditSave = (index) => {
    setMyIngredients((prev) => {
      const newArray = [...prev];
      // 💡 이름을 직접 수정하면 custom_name으로 저장 (스키마: 사전에 없는 재료명 직접 입력용 컬럼)
      //    protein/fat/carbs 등 나머지 영양소는 유지됩니다.
      newArray[index] = {
        ...newArray[index],
        custom_name: editItem.name,
        price: Number(editItem.price),
        calories: Number(editItem.calories),
      };
      return newArray;
    });
    setEditingIndex(null);
  };

  const handleEditCancel = () => {
    setEditingIndex(null);
  };

  // 💡 [핵심] 영양소 합산 (kcal → calories 필드명 변경, 나머지는 동일)
  //    Food_dictionary가 DECIMAL이므로 null 방어 후 합산합니다.
  const totalCalories = myIngredients.reduce((acc, item) => acc + (Number(item.calories) || 0), 0);
  const totalProtein = myIngredients.reduce((acc, item) => acc + (Number(item.protein) || 0), 0);
  const totalFat = myIngredients.reduce((acc, item) => acc + (Number(item.fat) || 0), 0);
  const totalCarbs = myIngredients.reduce((acc, item) => acc + (Number(item.carbs) || 0), 0);

  return (
    <div className="w-full max-w-[1400px] mx-auto p-4 md:p-10 flex flex-col gap-8 md:gap-12 animate-in fade-in duration-500">

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-8 md:gap-10 w-full">

        {/* 💡 왼쪽 구역: 업로드 바(위) + 영양 분석 리포트(아래) */}
        <div className="flex flex-col gap-6">
          <UploadCard onSaveIngredients={handleSaveIngredients} />

          <div className="bg-white p-8 md:p-10 rounded-[50px] shadow-sm border border-orange-100 flex-1 flex flex-col min-h-[350px]">
            <h2 className="text-2xl font-extrabold text-[#5D4037] mb-6 flex items-center gap-2">
              <PieChart className="text-orange-400" size={28} />
              누적 영양소 분석
            </h2>

            {myIngredients.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-2">
                <PieChart size={40} className="text-gray-200" />
                <p className="font-bold text-sm">영수증을 등록하면 영양소가 분석됩니다.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                {/* 칼로리 현황 */}
                <div className="bg-orange-50 p-6 rounded-3xl flex justify-between items-center border border-orange-100">
                  <div className="flex items-center gap-2 text-[#5D4037] font-black text-lg">
                    <Flame className="text-orange-500" /> 총 칼로리
                  </div>
                  <div className="text-3xl font-black text-orange-600">{totalCalories.toLocaleString()} kcal</div>
                </div>

                {/* 3대 영양소 */}
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="bg-blue-50 p-4 rounded-2xl">
                    <p className="text-blue-500 font-bold text-sm mb-1">단백질</p>
                    <p className="text-xl font-black text-blue-700">{Math.round(totalProtein)}g</p>
                  </div>
                  <div className="bg-red-50 p-4 rounded-2xl">
                    <p className="text-red-500 font-bold text-sm mb-1">지방</p>
                    <p className="text-xl font-black text-red-700">{Math.round(totalFat)}g</p>
                  </div>
                  <div className="bg-yellow-50 p-4 rounded-2xl">
                    <p className="text-yellow-600 font-bold text-sm mb-1">탄수화물</p>
                    <p className="text-xl font-black text-yellow-700">{Math.round(totalCarbs)}g</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 오른쪽 구역: 나의 식재료함 */}
        <div className="bg-white p-8 md:p-10 rounded-[50px] shadow-sm border border-orange-100 flex flex-col h-full min-h-[450px]">
          <h2 className="text-3xl font-extrabold text-[#5D4037] mb-6 flex items-center gap-2">
            <Refrigerator className="text-orange-400" size={32} />
            나의 식재료함
          </h2>

          <div className="bg-[#FFF9E7] rounded-3xl p-6 flex-1 border border-orange-50 overflow-y-auto">
            {myIngredients.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3 mt-10">
                <Receipt size={48} className="text-gray-300" />
                <p className="font-bold">아직 저장된 식재료가 없어요.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {myIngredients.map((item, index) => (
                  <li key={index} className="bg-white p-4 rounded-2xl shadow-sm font-bold text-gray-700 flex flex-col transition-all duration-200 group">

                    {editingIndex === index ? (
                      // ✏️ 수정 모드 (kcal → calories)
                      <div className="flex items-center gap-2 w-full">
                        <input type="text" value={editItem.name} onChange={(e) => setEditItem({ ...editItem, name: e.target.value })} className="flex-1 border border-orange-200 rounded-lg px-2 py-1 text-sm outline-none" />
                        <input type="number" value={editItem.price} onChange={(e) => setEditItem({ ...editItem, price: e.target.value })} className="w-20 border border-orange-200 rounded-lg px-2 py-1 text-sm outline-none" placeholder="가격" />
                        <input type="number" value={editItem.calories} onChange={(e) => setEditItem({ ...editItem, calories: e.target.value })} className="w-16 border border-orange-200 rounded-lg px-2 py-1 text-sm outline-none" placeholder="kcal" />
                        <button onClick={() => handleEditSave(index)} className="p-1 text-green-500"><Check size={18} /></button>
                        <button onClick={handleEditCancel} className="p-1 text-gray-400"><X size={18} /></button>
                      </div>
                    ) : (
                      // 📄 읽기 모드 (food_name/custom_name 표시, 수량/단위 뱃지 추가)
                      <div className="flex items-center justify-between w-full">
                        <div className="flex flex-col">
                          <span className="text-[#5D4037]">
                            {getInventoryItemName(item)}
                            {item.quantity && item.unit && (
                              <span className="text-xs text-gray-400 font-medium ml-1.5">{item.quantity}{item.unit}</span>
                            )}
                          </span>
                          <span className="text-xs text-orange-400 flex items-center gap-1 mt-1">
                            <Flame size={12}/> {item.calories ?? 0} kcal
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-orange-500 bg-orange-50 px-3 py-1 rounded-xl text-sm">
                            {Number(item.price || 0).toLocaleString()}원
                          </span>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleEditStart(index, item)} className="p-1.5 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-md"><Pencil size={16} /></button>
                            <button onClick={() => handleDelete(index)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md"><Trash2 size={16} /></button>
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

      </section>

      {/* 하단 인기 게시판 영역 */}
      <section className="bg-[#FFEBB7] p-6 md:p-10 rounded-[40px] md:rounded-[50px] shadow-sm w-full border border-orange-100">
        <div className="flex justify-between items-end mb-6 md:mb-8 px-2">
          <h2 className="text-2xl md:text-4xl font-black text-[#5D4037] font-sans">인기 게시판 🔥</h2>
          <button
            onClick={() => { navigate('/community'); window.scrollTo(0, 0); }}
            className="flex items-center gap-1 text-sm md:text-base font-bold text-orange-600 hover:text-orange-700 transition-colors"
          >
            더보기 <ChevronRight size={18} strokeWidth={3} />
          </button>
        </div>
        <PopularPosts />
      </section>

    </div>
  );
};

export default Home;
