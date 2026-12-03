import { Text, View, type JSX } from "nsh";
import { Button, Input } from "nsh/base";
import { categories, type Category } from "./model.ts";

export const color = {
  page: "#F3F6F0", paper: "#FFFFFF", ink: "#142D25", muted: "#536A61",
  green: "#176247", dark: "#133D30", mint: "#DDEDE0",
  line: "#DCE6DC", lime: "#D4F58C", error: "#9C302D",
};

export const row = { flexDirection: "row", alignItems: "center" } as const;
export const card = { backgroundColor: color.paper, borderRadius: 22, borderWidth: 1, borderColor: color.line };
export const small = { color: color.muted, fontSize: 13 };
export const title = { color: color.ink, fontSize: 24, fontWeight: "700" } as const;
export const body = { color: color.ink, fontSize: 15, fontWeight: "600" } as const;

export function Action(props: { label: string; run: () => void; primary?: boolean; disabled?: boolean; selected?: boolean }) {
  return (
    <Button accessibilityLabel={props.label} onPress={props.run} disabled={props.disabled} selected={props.selected}
      class="active:opacity-70"
      style={{
        minHeight: 44, justifyContent: "center", alignItems: "center", paddingHorizontal: 15,
        borderRadius: 14, opacity: props.disabled ? 0.55 : 1,
        backgroundColor: props.primary ? color.dark : props.selected ? color.lime : color.mint,
      }}
    >
      <Text style={{ fontSize: 14, fontWeight: "700", color: props.primary ? color.paper : color.dark }}>{props.label}</Text>
    </Button>
  );
}

export function Field(props: {
  label: string; value: string; change: (value: string) => void; placeholder?: string;
  submit?: () => void; masked?: boolean; max?: number; inline?: boolean; numeric?: boolean;
}) {
  return (
    <View style={{ flex: props.inline ? 1 : undefined, gap: 7, minWidth: 0 }}>
      {props.inline ? null : <Text style={body}>{props.label}</Text>}
      <Input accessibilityLabel={props.label} value={props.value} onChange={({ value }) => props.change(value)}
        onSubmit={props.submit} placeholder={props.placeholder} masked={props.masked} maxLength={props.max}
        keyboardType={props.numeric ? "number-pad" : "default"}
        style={{
          height: 49, borderRadius: 14, borderWidth: 1, borderColor: color.line,
          backgroundColor: color.paper, color: color.ink, paddingHorizontal: 13, fontSize: 16,
        }}
      />
    </View>
  );
}

export function CategoryMark(props: { category: Category; large?: boolean }) {
  const item = categories.find((category) => category.id === props.category)!;
  const size = props.large ? 64 : 44;
  return (
    <View style={{ width: size, height: size, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: item.color, flexShrink: 0 }}>
      <Text style={{ color: color.dark, fontSize: props.large ? 32 : 24, fontWeight: "700" }}>{item.mark}</Text>
    </View>
  );
}

export function Panel(props: { message: string; children?: JSX.Element }) {
  return (
    <View style={{ ...card, padding: 18, gap: 10, alignItems: "flex-start" }}>
      <Text style={small}>{props.message}</Text>
      {props.children}
    </View>
  );
}
