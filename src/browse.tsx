import { Text, View, signal, type Accessor } from "nsh";
import { Button } from "nsh/base";
import { quotesFor, search } from "./api.ts";
import { categories, yenLabel, type Product, type Quote } from "./model.ts";
import { Action, body, card, CategoryMark, color, Field, Panel, row, small, title } from "./ui.tsx";

type Result<T> = { status: "loading" } | { status: "error" } | { status: "ready"; items: T[] };

export function Browse(props: {
  saved: Accessor<string[]>; area: Accessor<string>; favorites?: boolean; open: (product: Product) => void;
  query: Accessor<string>; changeQuery: (query: string) => void; category: Accessor<string>; changeCategory: (category: string) => void;
}) {
  const results = signal<Result<Product>>({ status: "loading" });
  const submitted = signal(props.query().trim());
  let requestId = 0;

  async function load() {
    const id = ++requestId;
    const term = props.favorites ? "" : props.query();
    submitted.set(term.trim());
    results.set({ status: "loading" });
    try {
      const items = await search(term, props.area(), props.favorites ? "" : props.category(), props.favorites ? props.saved() : null);
      if (id === requestId) results.set({ status: "ready", items });
    } catch {
      if (id === requestId) results.set({ status: "error" });
    }
  }

  void load();

  return (
    <View style={{ gap: 19 }}>
      {props.favorites ? (
        <View style={{ gap: 5 }}>
          <Text style={title}>我的收藏</Text>
          <Text style={small}>此设备保存的商品</Text>
        </View>
      ) : (
        <>
          <View style={{ borderRadius: 25, backgroundColor: color.dark, padding: 20, gap: 12, overflow: "hidden" }}>
            <View style={{ position: "absolute", right: -43, top: -72, width: 210, height: 210, borderRadius: 105, borderWidth: 25, borderColor: "#205744" }} />
            <Text style={{ color: color.lime, fontSize: 13, fontWeight: "600" }}>日本本地药妆店</Text>
            <Text style={{ color: color.paper, fontSize: 31, fontWeight: "800" }}>药店比价</Text>
            <View style={{ ...row, gap: 8, marginTop: 2 }}>
              <Field label="商品名或 JAN 条码" placeholder="输入商品名或 JAN 条码" value={props.query()} change={props.changeQuery} submit={load} max={80} inline />
              <Button onPress={load} accessibilityLabel="搜索" class="active:opacity-70" style={{ paddingHorizontal: 16, height: 49, borderRadius: 14, justifyContent: "center", backgroundColor: color.lime }}>
                <Text style={{ ...body, color: color.dark }}>搜索</Text>
              </Button>
            </View>
          </View>
          <View style={{ ...row, gap: 7 }}>
            {categories.map((item) => (
              <Button onPress={() => { props.changeCategory(props.category() === item.id ? "" : item.id); void load(); }}
                accessibilityLabel={item.label} selected={props.category() === item.id} class="active:opacity-70"
                style={{ ...card, flex: 1, minWidth: 0, minHeight: 68, paddingVertical: 7, alignItems: "center", gap: 1,
                  borderColor: props.category() === item.id ? color.green : color.line }}>
                <View style={{ width: 30, height: 28, borderRadius: 9, backgroundColor: item.color, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ ...body, fontSize: 18 }}>{item.mark}</Text>
                </View>
                <Text style={{ ...body, fontSize: 12 }}>{item.label}</Text>
              </Button>
            ))}
          </View>
        </>
      )}
      <View style={{ gap: 8 }}>
        {props.favorites ? null : (
          <View style={{ ...row, justifyContent: "space-between" }}>
            <Text style={{ ...title, fontSize: 19 }}>{submitted() ? "搜索结果" : props.category() ? categories.find((item) => item.id === props.category())?.label : "商品目录"}</Text>
            <Text style={small}>含税 · 日元</Text>
          </View>
        )}
        {() => {
          const result = results();
          if (result.status === "loading") return <Panel message="正在加载商品…" />;
          if (result.status === "error") return <Panel message="商品加载失败。"><Action label="重试" run={load} /></Panel>;
          if (result.items.length === 0) return <Panel message={props.favorites ? "打开商品详情并收藏，即可在这里查看。" : submitted() ? "未找到商品，请试试包装上的日文名或 JAN 条码。" : "暂无商品。"} />;
          return result.items.map((item) => (
            <Button onPress={() => props.open(item)} accessibilityLabel={item.name} class="active:opacity-70"
              style={{ ...card, ...row, gap: 10, padding: 11 }}>
              <CategoryMark category={item.category} />
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text style={body}>{item.name}</Text>
                <Text style={small}>{[item.size, item.store_count ? item.store_count + " 家门店" : "暂无到店报价"].filter(Boolean).join(" · ")}</Text>
              </View>
              <View style={{ alignItems: "flex-end", gap: 1, flexShrink: 0 }}>
                <Text style={{ ...body, color: color.green, fontSize: 18 }}>{item.lowest_yen === null ? "—" : yenLabel(item.lowest_yen)}</Text>
                {item.lowest_yen === null ? null : <Text style={{ ...small, fontSize: 11 }}>{item.store_count ? "到店最低价" : "线上参考"}</Text>}
              </View>
              <Text style={{ ...small, fontSize: 20 }}>›</Text>
            </Button>
          ));
        }}
      </View>
    </View>
  );
}

export function Details(props: { product: Product; area: string; saved: boolean; toggle: () => void; back: () => void }) {
  const result = signal<Result<Quote>>({ status: "loading" });

  async function load() {
    result.set({ status: "loading" });
    try {
      result.set({ status: "ready", items: await quotesFor(props.product.jan, props.area) });
    } catch {
      result.set({ status: "error" });
    }
  }

  void load();
  return (
    <View style={{ gap: 14 }}>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Action label="‹ 返回" run={props.back} />
        <Action label={props.saved ? "★ 已收藏" : "☆ 收藏"} selected={props.saved} run={props.toggle} />
      </View>
      <View style={{ ...card, ...row, gap: 13, padding: 17 }}>
        <CategoryMark category={props.product.category} large />
        <View style={{ gap: 5, flex: 1, minWidth: 0 }}>
          <Text style={title}>{props.product.name}</Text>
          <Text style={small}>{[props.product.size, "JAN " + props.product.jan].filter(Boolean).join(" · ")}</Text>
        </View>
      </View>
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Text style={{ ...title, fontSize: 19 }}>门店报价</Text>
        <Text style={small}>{props.area || "全部地区"} · 含税价</Text>
      </View>
      {() => {
        const data = result();
        if (data.status === "loading") return <Panel message="正在加载报价…" />;
        if (data.status === "error") return <Panel message="报价加载失败。"><Action label="重试" run={load} /></Panel>;
        if (data.items.length === 0) return <Panel message="当前地区还没有这件商品的报价。" />;
        const lowestStore = data.items.find((quote) => quote.area !== "线上")?.yen;
        return data.items.map((quote) => (
          <View style={{ ...card, ...row, gap: 12, padding: 15,
            backgroundColor: quote.area !== "线上" && quote.yen === lowestStore ? color.mint : color.paper }}>
            <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
              <Text style={body}>{quote.store_name}</Text>
              <Text style={small}>{quote.area + " · " + quote.observed_on + " 实地记录"}</Text>
            </View>
            <View style={{ alignItems: "flex-end", gap: 2, flexShrink: 0 }}>
              <Text style={{ ...title, color: color.green, fontSize: 21 }}>{yenLabel(quote.yen)}</Text>
              {quote.area === "线上" ? <Text style={{ ...small, fontSize: 11 }}>线上参考</Text> :
                quote.yen === lowestStore ? <Text style={{ ...small, fontSize: 11 }}>到店最低</Text> : null}
            </View>
          </View>
        ));
      }}
      <Text style={small}>报价为记录时的价格与日期，实际价格和库存以门店为准。</Text>
    </View>
  );
}
