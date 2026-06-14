import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore, getIngredientById } from '@/store/useStore';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, AlertTriangle, Clock, Sparkles, ChefHat, Trash2, Carrot, Check, X, UtensilsCrossed } from 'lucide-react';
import type { StockIngredientWithStatus, ExpiryStatus, MatchedRecipe } from '@/types';

const statusConfig: Record<ExpiryStatus, { label: string; chipClass: string; barClass: string; bgClass: string; text: string }> = {
  expired: {
    label: '已过期',
    chipClass: 'bg-gray-200 text-gray-600',
    barClass: 'bg-gray-400',
    bgClass: 'from-gray-50 to-gray-100',
    text: '建议丢弃，不要食用哦',
  },
  urgent: {
    label: '紧急！',
    chipClass: 'bg-danger/10 text-danger-dark',
    barClass: 'bg-gradient-to-b from-danger to-red-500',
    bgClass: 'from-red-50 to-orange-50',
    text: '今天就吃掉它！',
  },
  warning: {
    label: '快吃',
    chipClass: 'bg-warn/10 text-warn-dark',
    barClass: 'bg-gradient-to-b from-warn to-amber-500',
    bgClass: 'from-amber-50 to-yellow-50',
    text: '本周内吃完比较好',
  },
  fresh: {
    label: '保鲜中',
    chipClass: 'bg-fresh/10 text-fresh-dark',
    barClass: 'bg-gradient-to-b from-fresh to-emerald-500',
    bgClass: 'from-green-50 to-emerald-50',
    text: '状态良好，慢慢吃～',
  },
};

export function Expiring() {
  const navigate = useNavigate();
  const {
    getStockWithStatus,
    getStockByStatus,
    removeStockIngredient,
    getMatchedRecipes,
    getMatchedRecipesForIngredients,
    batchRemoveStockIngredients,
  } = useStore();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showRecipeModal, setShowRecipeModal] = useState(false);
  const [recipeModalIngredients, setRecipeModalIngredients] = useState<
    { id: string; name: string; emoji: string }[]
  >([]);

  const allStock = getStockWithStatus();
  const { urgent, warning, fresh, expired } = getStockByStatus();
  const matchedRecipes = getMatchedRecipes();

  const allStockIds = useMemo(() => allStock.map((s) => s.id), [allStock]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === allStockIds.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(allStockIds));
    }
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleMarkUsed = () => {
    if (selectedIds.size === 0) return;
    const items = allStock.filter((s) => selectedIds.has(s.id));
    const ids = items.map((i) => i.id);
    setRecipeModalIngredients(
      items.map((i) => ({ id: i.id, name: i.name, emoji: i.emoji }))
    );
    batchRemoveStockIngredients(ids, 'used');
    setSelectedIds(new Set());
    setShowRecipeModal(true);
  };

  const handleMarkDiscarded = () => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    batchRemoveStockIngredients(ids, 'discarded');
    setSelectedIds(new Set());
  };

  const urgentRecipeFor = (item: StockIngredientWithStatus) => {
    return matchedRecipes
      .filter((r) => r.matchedIngredients.includes(item.id))
      .sort((a, b) => b.matchPercentage - a.matchPercentage)[0];
  };

  const recommendedForUsed = useMemo(() => {
    if (recipeModalIngredients.length === 0) return [];
    const ids = recipeModalIngredients.map((i) => i.id);
    return getMatchedRecipesForIngredients(ids).slice(0, 8);
  }, [recipeModalIngredients, getMatchedRecipesForIngredients]);

  const selectedItems = useMemo(
    () => allStock.filter((s) => selectedIds.has(s.id)),
    [selectedIds, allStock]
  );

  const renderSection = (title: string, emoji: string, items: StockIngredientWithStatus[], showRecipes = false) => {
    if (items.length === 0) return null;
    return (
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex items-center gap-2 mb-4">
          <span className="text-2xl">{emoji}</span>
          <h2 className="font-display text-lg text-gray-800">{title}</h2>
          <span className="chip-blue">{items.length}</span>
        </div>
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {items.map((item, idx) => {
              const config = statusConfig[item.status];
              const recipe = showRecipes ? urgentRecipeFor(item) : null;
              const isSelected = selectedIds.has(item.id);
              return (
                <TimelineItem
                  key={item.id}
                  item={item}
                  config={config}
                  index={idx}
                  recipe={recipe}
                  isSelected={isSelected}
                  selectMode={selectedIds.size > 0}
                  onToggleSelect={() => toggleSelect(item.id)}
                  onRemove={() => removeStockIngredient(item.id)}
                />
              );
            })}
          </AnimatePresence>
        </div>
      </motion.section>
    );
  };

  return (
    <div className={`min-h-screen ${selectedIds.size > 0 ? 'pb-44' : 'pb-28'}`}>
      <div className="max-w-lg mx-auto px-4 pt-8">
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="font-display text-3xl mb-1">
                ⏰ <span className="text-gradient">临期提醒</span>
              </h1>
              <p className="text-sm text-gray-500">
                按剩余天数排序，先吃快要过期的！
              </p>
            </div>
            {allStock.length > 0 && (
              <button
                onClick={toggleSelectAll}
                className={`flex-shrink-0 px-3 py-2 rounded-xl text-xs font-medium transition-all ${
                  selectedIds.size > 0
                    ? 'bg-brand-500 text-white shadow-soft'
                    : 'bg-cream-100 text-gray-600 hover:bg-cream-200'
                }`}
              >
                {selectedIds.size > 0
                  ? selectedIds.size === allStockIds.length
                    ? '取消全选'
                    : `已选 ${selectedIds.size} 项`
                  : '批量操作'}
              </button>
            )}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.05 }}
          className="grid grid-cols-4 gap-2 mb-8"
        >
          <StatCard
            count={urgent.length}
            label="紧急"
            emoji="🚨"
            color="from-danger to-red-400"
            delay={0.1}
          />
          <StatCard
            count={warning.length}
            label="快吃"
            emoji="⚠️"
            color="from-warn to-amber-400"
            delay={0.15}
          />
          <StatCard
            count={fresh.length}
            label="新鲜"
            emoji="✅"
            color="from-fresh to-emerald-400"
            delay={0.2}
          />
          <StatCard
            count={expired.length}
            label="过期"
            emoji="🗑️"
            color="from-gray-400 to-gray-500"
            delay={0.25}
          />
        </motion.div>

        {allStock.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="card p-8 text-center"
          >
            <div className="text-6xl mb-4">🧺</div>
            <h3 className="font-display text-xl text-gray-800 mb-2">还没有食材呢</h3>
            <p className="text-sm text-gray-500 mb-5">
              添加食材后，这里会自动帮你计算保质期并提醒～
            </p>
            <Link to="/ingredients">
              <button className="btn-primary">
                <Carrot size={18} /> 去添加食材
              </button>
            </Link>
          </motion.div>
        ) : (
          <>
            {renderSection('立即食用 🚨', '🔥', urgent, true)}
            {renderSection('尽快安排 ⚠️', '⏱️', warning, true)}
            {renderSection('保鲜中 ✅', '🌿', fresh)}
            {renderSection('已过期 🗑️', '💨', expired)}

            {urgent.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="card p-5 bg-gradient-to-r from-orange-50 via-red-50 to-amber-50 mb-8"
              >
                <div className="flex items-start gap-3">
                  <div className="text-4xl animate-bounce-subtle">🍳</div>
                  <div className="flex-1">
                    <h3 className="font-display text-lg text-gray-800 mb-2 flex items-center gap-2">
                      <Sparkles size={18} className="text-brand-500" />
                      先吃推荐
                    </h3>
                    <p className="text-sm text-gray-600 mb-4">
                      用临期食材可以做出这些菜，趁热打铁！
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {matchedRecipes
                        .filter((r) =>
                          urgent.some((u) => r.matchedIngredients.includes(u.id))
                        )
                        .slice(0, 5)
                        .map((r) => (
                          <Link key={r.id} to="/recipes">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white shadow-sm text-sm font-medium text-gray-700 hover:shadow-md transition-all cursor-pointer">
                              <span className="text-xl">{r.coverEmoji}</span>
                              {r.name}
                              <ChefHat size={12} className="text-brand-500" />
                            </span>
                          </Link>
                        ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="card p-5 bg-gradient-to-br from-blue-50 to-indigo-50"
            >
              <div className="flex items-start gap-3">
                <div className="text-3xl">💡</div>
                <div className="flex-1 text-sm text-gray-600">
                  <p className="font-medium text-gray-800 mb-1">小贴士</p>
                  <ul className="space-y-1 text-xs text-gray-500">
                    <li>• 点击右上角「批量操作」可一次性处理多种食材</li>
                    <li>• 想修改购买日期？去食材页点那个小日历图标～</li>
                    <li>• 葱姜蒜这类耐放的调料保质期默认很长，不用天天看</li>
                  </ul>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </div>

      <AnimatePresence>
        {selectedIds.size > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-cream-200 shadow-float"
          >
            <div className="max-w-lg mx-auto px-4 py-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-800">
                    已选 <span className="text-brand-500 font-display text-lg">{selectedIds.size}</span> 项
                  </span>
                  <button
                    onClick={clearSelection}
                    className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    取消选择
                  </button>
                </div>
                <div className="flex -space-x-2">
                  {selectedItems.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      className="w-6 h-6 rounded-full bg-cream-100 border-2 border-white flex items-center justify-center text-xs"
                      title={item.name}
                    >
                      {item.emoji}
                    </div>
                  ))}
                  {selectedIds.size > 5 && (
                    <div className="w-6 h-6 rounded-full bg-brand-100 border-2 border-white flex items-center justify-center text-[10px] text-brand-600 font-medium">
                      +{selectedIds.size - 5}
                    </div>
                  )}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleMarkDiscarded}
                  className="flex-1 py-3 px-4 rounded-2xl bg-gray-100 text-gray-700 font-medium hover:bg-gray-200 transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 size={18} />
                  已丢弃
                </button>
                <button
                  onClick={handleMarkUsed}
                  className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-brand-500 to-brand-400 text-white font-medium shadow-soft hover:shadow-float transition-all flex items-center justify-center gap-2"
                >
                  <UtensilsCrossed size={18} />
                  已用完做菜了
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showRecipeModal && (
          <RecipeRecommendationModal
            recipes={recommendedForUsed}
            usedIngredients={recipeModalIngredients}
            onClose={() => {
              setShowRecipeModal(false);
              setRecipeModalIngredients([]);
            }}
            onGoToRecipes={() => {
              setShowRecipeModal(false);
              setRecipeModalIngredients([]);
              navigate('/recipes');
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function StatCard({
  count,
  label,
  emoji,
  color,
  delay,
}: {
  count: number;
  label: string;
  emoji: string;
  color: string;
  delay: number;
}) {
  return (
    <motion.div
      key={`${count}-${label}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className={`card overflow-hidden bg-gradient-to-br ${color} text-white p-3 text-center relative`}
    >
      <div className="absolute -right-2 -top-2 text-3xl opacity-20">{emoji}</div>
      <div className="font-display text-2xl leading-tight">{count}</div>
      <div className="text-[10px] opacity-90 mt-0.5">{label}</div>
    </motion.div>
  );
}

function TimelineItem({
  item,
  config,
  index,
  recipe,
  isSelected,
  selectMode,
  onToggleSelect,
  onRemove,
}: {
  item: StockIngredientWithStatus;
  config: (typeof statusConfig)[ExpiryStatus];
  index: number;
  recipe?: MatchedRecipe;
  isSelected: boolean;
  selectMode: boolean;
  onToggleSelect: () => void;
  onRemove: () => void;
}) {
  const expiryDate = new Date(item.purchaseDate);
  expiryDate.setDate(expiryDate.getDate() + item.shelfLifeDays);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ delay: index * 0.03 }}
      className={`card overflow-hidden bg-gradient-to-r ${config.bgClass} transition-all ${
        isSelected ? 'ring-2 ring-brand-400 ring-offset-2' : ''
      }`}
    >
      <div className="flex">
        <div className={`w-1.5 flex-shrink-0 ${config.barClass}`} />
        <div className="flex-1 p-4 pl-5">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {selectMode && (
                <button
                  onClick={onToggleSelect}
                  className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                    isSelected
                      ? 'bg-brand-500 border-brand-500 text-white'
                      : 'border-gray-300 bg-white'
                  }`}
                >
                  {isSelected && <Check size={14} strokeWidth={3} />}
                </button>
              )}
              <motion.div
                className="text-4xl flex-shrink-0"
                whileHover={{ scale: 1.15, rotate: -10 }}
              >
                {item.emoji}
              </motion.div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-medium text-gray-800 truncate">{item.name}</h3>
                  <span className={`chip ${config.chipClass} flex-shrink-0`}>
                    {item.status === 'expired'
                      ? `过期${-item.remainingDays}天`
                      : item.status === 'urgent'
                      ? item.remainingDays === 0
                        ? '今天到期！'
                        : `剩${item.remainingDays}天`
                      : `剩${item.remainingDays}天`}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays size={11} />
                    到期 {expiryDate.toISOString().slice(5, 10)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={11} />
                    入库 {item.purchaseDate.slice(5)}
                  </span>
                </div>
              </div>
            </div>
            {!selectMode && (
              <button
                onClick={onRemove}
                className="flex-shrink-0 w-8 h-8 rounded-full bg-white/60 hover:bg-danger hover:text-white text-gray-400 flex items-center justify-center transition-all"
                title="移除"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          {item.status !== 'expired' && item.status !== 'fresh' && (
            <p className="text-xs text-gray-500 mb-2">{config.text}</p>
          )}
          {item.status === 'expired' && (
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <AlertTriangle size={11} className="text-gray-500" />
              {config.text}
            </p>
          )}

          {recipe && !selectMode && (
            <Link to="/recipes">
              <div className="mt-3 inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white shadow-sm hover:shadow-md transition-all cursor-pointer group">
                <span className="text-2xl group-hover:scale-110 transition-transform">
                  {recipe.coverEmoji}
                </span>
                <div>
                  <div className="text-sm font-medium text-gray-800 leading-tight">
                    试试 {recipe.name}？
                  </div>
                  <div className="text-[10px] text-gray-500">
                    匹配度 {recipe.matchPercentage}% · {recipe.cookTimeMinutes}分钟
                  </div>
                </div>
                <ChefHat size={14} className="text-brand-500 ml-1" />
              </div>
            </Link>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function RecipeRecommendationModal({
  recipes,
  usedIngredients,
  onClose,
  onGoToRecipes,
}: {
  recipes: MatchedRecipe[];
  usedIngredients: { id: string; name: string; emoji: string }[];
  onClose: () => void;
  onGoToRecipes: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ type: 'spring', damping: 25 }}
        className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-sm max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 border-b border-cream-200 bg-gradient-to-r from-brand-50 to-amber-50">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <h3 className="font-display text-xl text-gray-800 mb-1 flex items-center gap-2">
                <Sparkles size={20} className="text-brand-500" />
                太棒了！
              </h3>
              <p className="text-sm text-gray-600">
                你刚用完了 <span className="font-medium text-brand-600">{usedIngredients.length}</span> 种食材，可以试试这些菜～
              </p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/80 hover:bg-white flex items-center justify-center text-gray-500 transition-colors flex-shrink-0"
            >
              <X size={18} />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            {usedIngredients.map((ing) => (
              <span
                key={ing.id}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white text-xs font-medium text-gray-700 shadow-sm"
              >
                <span className="text-base">{ing.emoji}</span>
                {ing.name}
              </span>
            ))}
          </div>
        </div>

        <div className="p-5 overflow-y-auto max-h-[50vh] scrollbar-thin">
          {recipes.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-5xl mb-3">🍽️</div>
              <p className="text-sm text-gray-500">
                暂时没有匹配的菜谱，可以去菜谱页看看全部选项哦
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recipes.map((recipe, idx) => (
                <motion.div
                  key={recipe.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  className="card p-4 hover:shadow-soft transition-all cursor-pointer"
                  onClick={onGoToRecipes}
                >
                  <div className="flex gap-3">
                    <div className="text-4xl flex-shrink-0">{recipe.coverEmoji}</div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-gray-800 mb-1 truncate">
                        {recipe.name}
                      </h4>
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <span className="chip-blue">
                          <Clock size={10} /> {recipe.cookTimeMinutes}分钟
                        </span>
                        <span className="chip-green">
                          匹配度 {recipe.matchPercentage}%
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {recipe.matchedIngredients.slice(0, 4).map((id) => {
                          const ing = getIngredientById(id);
                          if (!ing) return null;
                          return (
                            <span
                              key={id}
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-fresh/10 text-fresh-dark"
                            >
                              <span>{ing.emoji}</span>
                              {ing.name}
                            </span>
                          );
                        })}
                        {recipe.matchedIngredients.length > 4 && (
                          <span className="text-[10px] text-gray-400">
                            +{recipe.matchedIngredients.length - 4}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChefHat size={16} className="text-brand-400 flex-shrink-0 mt-1" />
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 border-t border-cream-200 flex gap-3">
          <button onClick={onClose} className="flex-1 btn-secondary">
            知道了
          </button>
          <button onClick={onGoToRecipes} className="flex-1 btn-primary">
            <ChefHat size={16} /> 去菜谱页
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
