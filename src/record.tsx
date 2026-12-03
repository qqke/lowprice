import { signal, Text, View, type Accessor } from "nsh";
import { Storage } from "nsh/storage";
import { demo, recordPrice, search, signIn } from "./api.ts";
import { categories, parseYen, validJan, yenLabel, type Category, type Product, type Store } from "./model.ts";
import { Action, body, card, color, Field, Panel, row, small, title } from "./ui.tsx";

export function Record(props: {
  stores: Accessor<Store[]>; storeState: Accessor<"loading" | "ready" | "error">; reloadStores: () => void;
}) {
  const session = signal<{ token: string; expires: number } | null>(null);
  const email = signal("");
  const password = signal("");
  const jan = signal("");
  const product = signal<Product | null>(null);
  const name = signal("");
  const size = signal("");
  const category = signal<Category>("daily");
  const storeId = signal(0);
  const storeFilter = signal("");
  const choosingStore = signal(false);
  const yen = signal("");
  const checkedJan = signal("");
  const busy = signal(false);
  const message = signal("");
  const saved = signal(false);

  if (!demo) {
    Storage.getItem("last-store").then((value) => {
      if (!storeId()) storeId.set(Number(value) || 0);
    }).catch(() => {});
  }

  async function submit(operation: () => Promise<void>) {
    if (busy()) return;
    busy.set(true);
    saved.set(false);
    message.set("");
    try {
      await operation();
    } catch (error) {
      message.set(error instanceof Error ? error.message : "操作失败，请重试。");
    } finally {
      busy.set(false);
    }
  }

  function login() {
    void submit(async () => {
      if (!email().trim() || !password()) throw new Error("请输入邮箱和密码。");
      const result = await signIn(email().trim(), password());
      password.set("");
      if (result.user.app_metadata.lowprice_admin !== true) throw new Error("当前账号没有录价权限。");
      session.set({ token: result.access_token, expires: Date.now() + result.expires_in * 1000 });
    });
  }

  function checkJan() {
    void submit(async () => {
      const value = jan().normalize("NFKC").trim();
      if (!validJan(value)) throw new Error("请输入有效的 8 位或 13 位 JAN 条码。");
      const matches = await search(value, "");
      if (jan().normalize("NFKC").trim() !== value) return;
      product.set(matches.find((item) => item.jan === value) ?? null);
      checkedJan.set(value);
    });
  }

  function save() {
    void submit(async () => {
      const active = session();
      if (!active || active.expires <= Date.now()) {
        session.set(null);
        throw new Error("登录已失效，请重新登录。");
      }
      const amount = parseYen(yen());
      const item = product();
      const store = props.stores().find((entry) => entry.store_id === storeId());
      const barcode = jan().normalize("NFKC").trim();
      if (barcode !== checkedJan()) throw new Error("请先确认 JAN 条码。");
      if (!item && !name().trim()) throw new Error("请输入商品名称。");
      if (!store) throw new Error("请选择门店。");
      if (amount === null) throw new Error("请输入 1 至 1,000,000 的整数日元金额。");
      try {
        await recordPrice({ jan: barcode, name: item?.name ?? name().trim(), size: item?.size ?? size().trim(),
          category: item?.category ?? category(), store_id: store.store_id, yen: amount }, active.token);
      } catch (error) {
        if (error instanceof Error && error.message.startsWith("登录已失效")) session.set(null);
        throw error;
      }
      message.set("已保存 · " + store.store_name + " · " + yenLabel(amount));
      saved.set(true);
      jan.set("");
      checkedJan.set("");
      product.set(null);
      name.set("");
      size.set("");
      yen.set("");
      Storage.setItem("last-store", String(store.store_id)).catch(() => {});
    });
  }

  return (
    <View style={{ gap: 13 }}>
      <Text style={title}>录入价格</Text>
      {demo ? <Panel message="演示站可以浏览报价。连接 Supabase 后，授权管理员可在这里录入实地价格。" /> : null}
      {() => message() ? <Text style={{ ...body, color: saved() ? color.green : color.error }}>{message()}</Text> : null}
      {() => {
        if (demo) return null;
        if (!session()) return (
          <View style={{ ...card, padding: 16, gap: 12 }}>
            <Text style={body}>管理员登录</Text>
            <Field label="邮箱" value={email()} change={email.set} max={254} />
            <Field label="密码" value={password()} change={password.set} masked submit={login} />
            <Action label={busy() ? "登录中…" : "登录"} primary disabled={busy()} run={login} />
          </View>
        );
        const store = props.stores().find((entry) => entry.store_id === storeId());
        return (
          <View style={{ ...card, padding: 16, gap: 13 }}>
            <Field label="JAN 条码" value={jan()} change={(value) => { jan.set(value); checkedJan.set(""); }} numeric max={13} submit={checkJan} />
            <Action label={busy() && !checkedJan() ? "处理中…" : "确认商品"} disabled={busy()} run={checkJan} />
            {checkedJan() ? (
              <>
                {product() ? <Text style={body}>{product()?.name}</Text> : (
                  <>
                    <Field label="新商品名称" value={name()} change={name.set} max={150} />
                    <Field label="规格（选填）" value={size()} change={size.set} max={60} />
                    <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
                      {categories.map((item) => <Action label={item.label} selected={category() === item.id} run={() => category.set(item.id)} />)}
                    </View>
                  </>
                )}
                <Text style={body}>实地门店</Text>
                {props.storeState() === "error" ? <Panel message="门店加载失败。"><Action label="重试" run={props.reloadStores} /></Panel> : (
                  <Action label={store?.store_name ?? "选择门店"} run={() => choosingStore.set(!choosingStore())} />
                )}
                {choosingStore() ? (
                  <>
                    <Field label="筛选门店或地区" value={storeFilter()} change={storeFilter.set} max={80} inline />
                    {props.stores().filter((entry) => (entry.store_name + " " + entry.area).includes(storeFilter().trim())).slice(0, 8)
                      .map((entry) => <Action label={entry.store_name} selected={storeId() === entry.store_id}
                        run={() => { storeId.set(entry.store_id); choosingStore.set(false); }} />)}
                    {props.storeState() === "ready" && props.stores().length === 0 ? <Text style={small}>请先在数据库中添加门店。</Text> : null}
                  </>
                ) : null}
                <Field label="含税价（日元）" value={yen()} change={yen.set} numeric max={10} submit={save} />
                <Action label={busy() ? "处理中…" : "保存价格"} disabled={busy()} primary run={save} />
              </>
            ) : null}
            <Action label="退出录价" disabled={busy()} run={() => { session.set(null); message.set(""); }} />
          </View>
        );
      }}
    </View>
  );
}
