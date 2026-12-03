import { mount, Scroll, signal, Storage, Text, View } from "nsh";
import { Button } from "nsh/base";
import { demo, listAreas } from "./src/api.ts";
import { Browse, Details } from "./src/browse.tsx";
import { Record } from "./src/record.tsx";
import { validJan, type Product } from "./src/model.ts";
import { Action, body, card, color, Field, Panel, row, small, title } from "./src/ui.tsx";

type Tab = "browse" | "saved" | "record";
type Screen = Tab | "area" | "detail";
const tabs = [
  { id: "browse", label: "查价", mark: "⌕" },
  { id: "saved", label: "收藏", mark: "☆" },
  { id: "record", label: "录价", mark: "+" },
] as const;

function App() {
  const screen = signal<Screen>("browse");
  const active = signal<Tab>("browse");
  const area = signal(demo ? "横浜市" : "");
  const areas = signal<string[]>([]);
  const areaFilter = signal("");
  const storeState = signal<"loading" | "ready" | "error">("loading");
  const selected = signal<Product | null>(null);
  const saved = signal<string[]>([]);
  const preferenceMessage = signal("");
  const query = signal("");
  const category = signal("");
  const ready = signal(false);

  async function loadStores() {
    storeState.set("loading");
    try {
      areas.set(await listAreas());
      storeState.set("ready");
    } catch {
      storeState.set("error");
    }
  }

  async function loadPreferences() {
    try {
      const suffix = demo ? "-demo" : "";
      const [district, items] = await Promise.all([Storage.getItem("area" + suffix), Storage.getItem("saved" + suffix)]);
      if (district !== null && district !== undefined) area.set(district);
      const parsed: unknown = JSON.parse(items || "[]");
      if (Array.isArray(parsed)) saved.set(parsed.filter((jan): jan is string => typeof jan === "string" && validJan(jan)).slice(0, 40));
    } catch {
      preferenceMessage.set("无法读取此设备的收藏与地区设置。");
    } finally {
      ready.set(true);
    }
  }

  void loadStores();
  void loadPreferences();

  function show(tab: Tab) {
    active.set(tab);
    screen.set(tab);
  }

  function open(product: Product) {
    selected.set(product);
    screen.set("detail");
  }

  async function toggleSaved(jan: string) {
    const previous = saved();
    if (!previous.includes(jan) && previous.length >= 40) {
      preferenceMessage.set("收藏已满，请先移除一个商品。");
      return;
    }
    const next = previous.includes(jan) ? previous.filter((item) => item !== jan) : [...previous, jan];
    saved.set(next);
    preferenceMessage.set("");
    try {
      await Storage.setItem(demo ? "saved-demo" : "saved", JSON.stringify(next));
    } catch {
      preferenceMessage.set("当前收藏无法保存到此设备。");
    }
  }

  function chooseArea(value: string) {
    area.set(value);
    screen.set(active());
    Storage.setItem(demo ? "area-demo" : "area", value).catch(() => preferenceMessage.set("地区设置无法保存到此设备。"));
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.page }}>
      <View style={{ width: "100%", maxWidth: 672, alignSelf: "center", flex: 1, minHeight: 0 }}>
        <View style={{ ...row, paddingHorizontal: 16, paddingVertical: 9, gap: 9 }}>
          <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: color.dark, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: color.lime, fontSize: 21, fontWeight: "800" }}>L</Text>
          </View>
          <Text style={{ ...title, fontSize: 21, flex: 1 }}>Lowprice</Text>
          <Action label={(area() || "全部地区") + " ▾"} run={() => screen.set("area")} />
        </View>
        <Scroll style={{ flex: 1, minHeight: 0 }}>
          <View style={{ gap: 12, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 20 }}>
            {demo ? <Text style={{ ...small, fontSize: 12 }}>演示数据 · 价格与门店仅供体验</Text> : null}
            {() => preferenceMessage() ? <Text style={{ ...small, color: color.error }}>{preferenceMessage()}</Text> : null}
            {() => {
              if (!ready()) return <Panel message="正在读取设置…" />;
              switch (screen()) {
                case "browse": return <Browse saved={saved} area={area} open={open} query={query} changeQuery={query.set} category={category} changeCategory={category.set} />;
                case "saved": return <Browse saved={saved} area={area} open={open} query={query} changeQuery={query.set} category={category} changeCategory={category.set} favorites />;
                case "detail": {
                  const product = selected()!;
                  return <Details product={product} area={area()} saved={saved().includes(product.jan)} toggle={() => void toggleSaved(product.jan)} back={() => screen.set(active())} />;
                }
                case "record": return <Record />;
                case "area": return (
                  <View style={{ gap: 12 }}>
                    <Text style={title}>选择地区</Text>
                    <Action label="全部地区" selected={!area()} run={() => chooseArea("")} />
                    <Field label="搜索城市" placeholder="例如 横浜市" value={areaFilter()} change={areaFilter.set} inline max={50} />
                    {storeState() === "loading" ? <Panel message="正在加载地区…" /> : null}
                    {storeState() === "error" ? <Panel message="地区加载失败。"><Action label="重试" run={loadStores} /></Panel> : null}
                    {areas().filter((district) => district.includes(areaFilter().normalize("NFKC").trim())).slice(0, 24).map((district) => (
                      <Action label={district} selected={area() === district} run={() => chooseArea(district)} />
                    ))}
                    {areas().length > 24 && !areaFilter() ? <Text style={small}>输入城市名称查找更多地区。</Text> : null}
                  </View>
                );
              }
            }}
          </View>
        </Scroll>
        <View style={{ ...card, ...row, borderRadius: 19, marginHorizontal: 16, marginBottom: 8, padding: 4, gap: 4 }}>
          {tabs.map((tab) => (
            <Button accessibilityLabel={tab.label} selected={active() === tab.id} onPress={() => show(tab.id)}
              class="active:opacity-70" style={{ ...row, flex: 1, minHeight: 49, justifyContent: "center", gap: 6,
                borderRadius: 15, backgroundColor: active() === tab.id ? color.mint : color.paper }}>
              <Text style={{ ...body, fontSize: 22, color: color.green }}>{tab.mark}</Text>
              <Text style={{ ...body, fontSize: 14 }}>{tab.label}</Text>
            </Button>
          ))}
        </View>
      </View>
    </View>
  );
}

mount(App);
