import { FormEvent, useState } from 'react';
import {
  isSideChoice,
  api,
  chargedByCount,
  Dish,
  DishGroup,
  DishInput,
  groupLabel,
  GROUPS,
  Meal,
  MEAL_ICON,
  MEAL_LABEL,
  MEALS,
  Pricing,
  PRICING_LABEL,
  priceLabel,
  rupees,
} from '../api';
import { useApi } from './useApi';

const blank = (meal: Meal): DishInput => ({
  meal,
  group: GROUPS[meal][0],
  name: '',
  price: 0,
  pricing: 'fixed',
  setSize: null,
  countEnabled: false,
});

/** The dishes the admin sets up once and ticks when posting a meal. */
export function DishesPage({ onAuthError }: { onAuthError: () => void }) {
  const { data: dishes, error, setError, reload } = useApi<Dish[]>(() => api.dishes(), [], onAuthError);
  const [editing, setEditing] = useState<Dish | null>(null);

  return (
    <div className="stack">
      <DishForm
        key={editing?.id ?? 'new'}
        editing={editing}
        onDone={() => {
          setEditing(null);
          reload();
        }}
        onError={setError}
      />
      {error && <p className="error">{error}</p>}

      {dishes &&
        MEALS.map((meal) => (
          <section key={meal} className="card">
            <h2>
              <span className="meal-icon">{MEAL_ICON[meal]}</span>
              {MEAL_LABEL[meal]}
            </h2>
            {GROUPS[meal].map((group) => {
              const list = dishes.filter((d) => d.meal === meal && d.group === group);
              return (
                <div key={group} className="dish-group">
                  <h3>{groupLabel(meal, group)}</h3>
                  {list.length === 0 ? (
                    <p className="muted">No dishes yet.</p>
                  ) : (
                    <table className="dishes-table">
                      <tbody>
                        {list.map((d) => (
                          <tr key={d.id} className={d.active ? '' : 'hidden-dish'}>
                            <td className="dish-name">{d.name}</td>
                            <td>{priceLabel(d)}</td>
                            <td>
                              <span className={chargedByCount(d.pricing) ? 'pill posted' : 'pill'}>
                                {PRICING_LABEL[d.pricing]}
                              </span>
                            </td>
                            <td>
                              {isSideChoice(d.meal, d) ? (
                                'Asks yes/no'
                              ) : d.countEnabled ? (
                                'Asks for count'
                              ) : (
                                <span className="muted">No count</span>
                              )}
                            </td>
                            <td className="row-actions">
                              <button className="link" onClick={() => setEditing(d)}>
                                Edit
                              </button>
                              <button
                                className="link"
                                onClick={() => api.updateDish(d.id, { active: !d.active }).then(reload).catch(setError)}
                              >
                                {d.active ? 'Hide' : 'Show'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
          </section>
        ))}
    </div>
  );
}

function DishForm(props: { editing: Dish | null; onDone: () => void; onError: (e: unknown) => void }) {
  const { editing, onDone, onError } = props;
  const [dish, setDish] = useState<DishInput>(editing ?? blank('breakfast'));
  const [saved, setSaved] = useState<string | null>(null);
  const set = (changes: Partial<DishInput>) => setDish((d) => ({ ...d, ...changes }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const { meal, group, name, price, pricing, countEnabled } = dish;
      const setSize = pricing === 'per_set' ? (dish.setSize ?? 2) : null;
      const body: DishInput = { meal, group, name: name.trim(), price, pricing, setSize, countEnabled };
      if (editing) await api.updateDish(editing.id, body);
      else await api.addDish(body);
      setSaved(`${body.name} ${editing ? 'updated' : 'added'}.`);
      setDish(blank(dish.meal));
      onDone();
    } catch (err) {
      onError(err);
    }
  };

  const counted = chargedByCount(dish.pricing);
  const isMain = dish.group === 'main';
  const yesNo = isSideChoice(dish.meal, dish);
  // Sets are for main dishes only: moving a set dish to another group makes it per piece.
  const setGroup = (group: DishGroup) =>
    set(group !== 'main' && dish.pricing === 'per_set' ? { group, pricing: 'per_piece', setSize: null } : { group });

  return (
    <form className="card" onSubmit={save}>
      <h2>{editing ? `Edit ${editing.name}` : 'Add a dish'}</h2>
      <p className="muted">
        Set up each dish once. When posting a meal you tick the dishes served that day. Changing a price later does not
        change menus already posted.
      </p>
      <div className="dish-form">
        <label>
          Meal time
          <select
            value={dish.meal}
            onChange={(e) => {
              const meal = e.target.value as Meal;
              set({ meal, group: GROUPS[meal][0] });
            }}
          >
            {MEALS.map((m) => (
              <option key={m} value={m}>
                {MEAL_LABEL[m]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Group
          <select value={dish.group} onChange={(e) => setGroup(e.target.value as DishGroup)}>
            {GROUPS[dish.meal].map((g) => (
              <option key={g} value={g}>
                {groupLabel(dish.meal, g)}
              </option>
            ))}
          </select>
        </label>
        <label className="grow">
          Name
          <input
            value={dish.name}
            maxLength={60}
            onChange={(e) => set({ name: e.target.value })}
            placeholder={dish.meal === 'lunch' && dish.group === 'main' ? 'Lemon rice' : 'Dosa'}
          />
        </label>
        <label>
          Price (₹)
          <input type="number" min={0} value={dish.price} onChange={(e) => set({ price: Number(e.target.value) })} />
        </label>
        <label>
          Pricing
          <select
            value={dish.pricing}
            onChange={(e) => {
              const pricing = e.target.value as Pricing;
              set({
                pricing,
                setSize: pricing === 'per_set' ? (dish.setSize ?? 2) : null,
                countEnabled: chargedByCount(pricing) ? true : dish.countEnabled,
              });
            }}
          >
            <option value="per_piece">Per piece (price × count)</option>
            {isMain && <option value="per_set">Per set (e.g. a pair)</option>}
            <option value="fixed">Fixed price</option>
          </select>
        </label>
        {dish.pricing === 'per_set' && (
          <label>
            Pieces in a set
            <input
              type="number"
              min={2}
              max={10}
              value={dish.setSize ?? 2}
              onChange={(e) => set({ setSize: Number(e.target.value) })}
            />
          </label>
        )}
        {!yesNo && (
          <label className="check">
            <input
              type="checkbox"
              checked={counted || dish.countEnabled}
              disabled={counted}
              onChange={(e) => set({ countEnabled: e.target.checked })}
            />
            Ask customers how many
          </label>
        )}
      </div>
      <p className="muted small">
        {dish.pricing === 'per_piece'
          ? `Customers enter how many; they pay ${priceLabel(dish)} × count.`
          : dish.pricing === 'per_set'
            ? `Customers enter how many sets (${dish.setSize ?? 2} pieces each); they pay ${rupees(dish.price)} × sets.`
            : yesNo
              ? `Customers who eat lunch say yes or no to this side dish; a no takes ${priceLabel(dish)} off their lunch.`
              : dish.countEnabled
                ? `Customers pay ${priceLabel(dish)} once and enter how many, so you know how much to make.`
                : `Customers pay ${priceLabel(dish)} once when they say yes.`}
      </p>
      <div className="row">
        <button type="submit" disabled={!dish.name.trim()}>
          {editing ? 'Save dish' : 'Add dish'}
        </button>
        {editing && (
          <button type="button" className="link" onClick={onDone}>
            Cancel
          </button>
        )}
      </div>
      {saved && <p className="ok">{saved}</p>}
    </form>
  );
}
