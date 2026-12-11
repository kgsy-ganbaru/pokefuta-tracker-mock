"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { updateOwnershipAction } from "@/app/actions/ownership";
import { detailHref, getAdjacentIds, readListSnapshot } from "@/app/utils/pokefutaListNavigation";
import LoadingOverlay from "@/app/components/LoadingOverlay";

type Pokefuta = {
  id: number;
  address: string;
  difficulty_code: string;
  image_url: string | null;
  pokemon_names: string[];
};

type Owner = {
  nickname: string;
  count: number;
};

type Props = {
  pokefuta: Pokefuta;
  owners: Owner[];
  isLoggedIn: boolean;
  initialCount: number;
  listKey: string | null;
};

const DISCARD_MESSAGE = "保存していない所持枚数の変更があります。変更を破棄して移動しますか？";

export default function DetailClient({
  pokefuta,
  owners,
  isLoggedIn,
  initialCount,
  listKey,
}: Props) {
  const router = useRouter();
  const [draftCount, setDraftCount] = useState<number | null>(null);
  const [listIds, setListIds] = useState<number[]>([]);
  const [guestWarning, setGuestWarning] = useState(false);
  const touchStartRef = useRef<{
    x: number;
    y: number;
  } | null>(null);
  const hasSwipedRef = useRef(false);
  const [state, formAction, pending] = useActionState(updateOwnershipAction, {});
  const savedCount = state.savedCount ?? initialCount;
  const count = draftCount ?? savedCount;
  const isDirty = count !== savedCount;
  const { previous, next } = getAdjacentIds(listIds, pokefuta.id);

  useEffect(() => {
    const snapshot = readListSnapshot(listKey);
    if (!snapshot) return;
    // The source list is stored only in the tab that opened this detail.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setListIds(snapshot.ids);
  }, [listKey]);

  useEffect(() => {
    if (!isDirty) return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [isDirty]);

  const allowNavigation = () => !pending && (!isDirty || window.confirm(DISCARD_MESSAGE));
  const returnToList = () => {
    if (!allowNavigation()) return;
    if (listIds.includes(pokefuta.id)) {
      router.back();
    } else {
      router.push("/");
    }
  };
  const moveTo = (id: number) => {
    if (!allowNavigation()) return;
    // The original list stays immediately behind the whole editing session.
    router.replace(detailHref(id, listKey));
  };

  return (
    <main
      className="max-w-3xl mx-auto px-4 py-6 pb-16"
      onTouchStart={(event) => {
        const touch = event.touches[0];
        touchStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
        };
        hasSwipedRef.current = false;
      }}
      onTouchMove={(event) => {
        if (!touchStartRef.current || hasSwipedRef.current) {
          return;
        }
        const touch = event.touches[0];
        const deltaX = touch.clientX - touchStartRef.current.x;
        const deltaY = touch.clientY - touchStartRef.current.y;
        if (
          deltaX > 70 &&
          Math.abs(deltaX) > Math.abs(deltaY) * 1.2
        ) {
          hasSwipedRef.current = true;
          returnToList();
        }
      }}
      onTouchEnd={() => {
        touchStartRef.current = null;
        hasSwipedRef.current = false;
      }}
    >
      <div className="mb-4">
        <button type="button" onClick={returnToList} disabled={pending} className="pft-back-button disabled:opacity-50">
          一覧に戻る
        </button>
      </div>

      {/* 基本情報 */}
      <section className="bg-white border rounded-xl p-5 mb-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <img
            src={pokefuta.image_url ?? "/no-image.png"}
            alt="ポケふた"
            className="w-34 h-34 object-cover rounded-lg"
          />

          <h1 className="text-base font-semibold">
            {pokefuta.pokemon_names.join(" / ")}
          </h1>

          <p className="text-sm text-gray-600">{pokefuta.address}</p>

          <span className="text-sm font-semibold">
            難易度：{pokefuta.difficulty_code}
          </span>
        </div>
      </section>

      {/* 更新UI */}
      <section className="bg-white border rounded-xl p-5 mb-6">
        <h2 className="text-md font-semibold mb-4 text-center">
          あなたの所持枚数
        </h2>

        <div className="flex items-center justify-center gap-8 mb-6">
          <button
            type="button"
            aria-label="所持枚数を減らす"
            disabled={pending || count === 0}
            onClick={() => setDraftCount((c) => Math.max(0, (c ?? savedCount) - 1))}
            className="w-12 h-12 rounded-full border text-2xl"
          >
            −
          </button>

          <div className="text-2xl font-semibold">{count} 枚</div>

          <button
            type="button"
            aria-label="所持枚数を増やす"
            disabled={pending}
            onClick={() => setDraftCount((c) => (c ?? savedCount) + 1)}
            className="w-12 h-12 rounded-full border text-2xl"
          >
            ＋
          </button>
        </div>

        <form
          action={formAction}
          className="flex flex-col items-center gap-3"
          onSubmit={(event) => {
            if (!isLoggedIn) {
              event.preventDefault();
              setGuestWarning(true);
            }
          }}
        >
          <input type="hidden" name="pokefutaId" value={pokefuta.id} />
          <input type="hidden" name="count" value={count} />

          <button
            type="submit"
            disabled={pending}
            className="px-8 py-3 rounded-full bg-blue-600 text-white font-semibold disabled:opacity-70"
          >
            更新する
          </button>
          {pending && <LoadingOverlay />}

          {state.error && (
            <p className="text-sm text-red-600">{state.error}</p>
          )}
          {state.success && !isDirty && (
            <p className="text-sm text-green-600">更新しました</p>
          )}
          {guestWarning && (
            <p className="text-sm text-center text-gray-500">
              ポケふたを登録するにはログインが必要です
            </p>
          )}
        </form>
      </section>

      {listIds.includes(pokefuta.id) && (
        <nav aria-label="前後のポケふた" className="mb-6 flex justify-between gap-3">
          <button type="button" disabled={pending || previous === null}
            onClick={() => previous !== null && moveTo(previous)}
            className="pft-back-button disabled:cursor-default disabled:opacity-40">
            ← 前のポケふた
          </button>
          <button type="button" disabled={pending || next === null}
            onClick={() => next !== null && moveTo(next)}
            className="pft-back-button disabled:cursor-default disabled:opacity-40">
            次のポケふた →
          </button>
        </nav>
      )}

      {/* 所持利用者一覧 */}
      <section className="bg-white border rounded-xl p-5">
        <h2 className="text-md font-semibold mb-2">所持利用者</h2>

        {owners.length === 0 ? (
          <p className="text-sm text-gray-500">このポケふたを所持している利用者はいません。</p>
        ) : (
          <div className="max-h-64 overflow-y-auto pr-2">
            <ul className="divide-y">
              {owners.map((o, index) => (
                <li
                  key={`${o.nickname}-${o.count}-${index}`}
                  className="flex justify-between py-2 text-sm"
                >
                  <span>{o.nickname}</span>
                  <span>{o.count} 枚</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

    </main>
  );
}
