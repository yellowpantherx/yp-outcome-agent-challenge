function cents(value: number): number {
  return Math.round(value * 100) / 100;
}

export function money(value: number, sign = false): string {
  const rounded = cents(value);
  const body = `$${Math.abs(rounded).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  if (rounded < 0) return `-${body}`;
  if (sign && rounded > 0) return `+${body}`;
  return body;
}

export function pnlClass(value: number): string {
  const rounded = cents(value);
  if (rounded > 0) return "up";
  if (rounded < 0) return "down";
  return "";
}

export function percent(value: number): string {
  const body = `${Math.abs(value * 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
  if (value > 0) return `+${body}`;
  if (value < 0) return `-${body}`;
  return body;
}

export function price(value: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function rate(wins: number, decided: number): string {
  if (!decided) return "n/a";
  return `${((wins / decided) * 100).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

const timeZone = "Asia/Kuala_Lumpur";

const dateFmt = new Intl.DateTimeFormat("en-US", {
  timeZone,
  month: "short",
  day: "numeric",
  year: "numeric",
});

const timeFmt = new Intl.DateTimeFormat("en-US", {
  timeZone,
  hour: "numeric",
  minute: "2-digit",
});

export function when(iso: string): string {
  const date = new Date(iso);
  return `${dateFmt.format(date)}, ${timeFmt.format(date)} MYT`;
}

export function whenShort(iso: string): string {
  const date = new Date(iso);
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
  }).format(date);
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  return `${day}, ${clock} MYT`;
}

export function dayLabel(iso: string): string {
  return `${dateFmt.format(new Date(iso))} MYT`;
}

export function clockMYT(ms: number): string {
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
  return `${clock} MYT`;
}
