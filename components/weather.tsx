"use client";
import { useEffect, useState } from "react";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Droplets, MapPin, Moon, Sun, Wind, type LucideIcon } from "lucide-react";
import { Section } from "@/components/ui";
import { WD_LONG } from "@/lib/dates";
import { cx } from "@/lib/format";

// Free, key-less forecast from Open-Meteo. Location comes from the browser (asked once);
// if it is refused or unavailable we fall back to Ho Chi Minh City.
const FALLBACK = { lat: 10.78, lon: 106.7, name: "Ho Chi Minh City" };
const KEY = "daybook.weather";
const TTL = 30 * 60_000;

type Forecast = {
  at: number;
  place: string;
  temp: number;
  feels: number;
  code: number;
  isDay: boolean;
  wind: number;
  humidity: number;
  days: { date: string; code: number; hi: number; lo: number; rain: number }[];
  hours: { time: string; code: number; temp: number; rain: number; day: boolean }[];
};

function describe(code: number): { label: string; Icon: LucideIcon; night?: LucideIcon } {
  if (code === 0) return { label: "Clear", Icon: Sun, night: Moon };
  if (code <= 2) return { label: "Partly cloudy", Icon: CloudSun, night: Cloud };
  if (code === 3) return { label: "Overcast", Icon: Cloud };
  if (code === 45 || code === 48) return { label: "Fog", Icon: CloudFog };
  if (code >= 51 && code <= 57) return { label: "Drizzle", Icon: CloudDrizzle };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: code >= 80 ? "Showers" : "Rain", Icon: CloudRain };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "Snow", Icon: CloudSnow };
  if (code >= 95) return { label: "Thunderstorm", Icon: CloudLightning };
  return { label: "Cloudy", Icon: Cloud };
}

function Icon({ code, day = true, size = 20, className }: { code: number; day?: boolean; size?: number; className?: string }) {
  const d = describe(code);
  const I = !day && d.night ? d.night : d.Icon;
  return <I size={size} strokeWidth={1.7} className={className} aria-hidden />;
}

function position(): Promise<{ lat: number; lon: number; name: string }> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(FALLBACK);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, name: "Your location" }),
      () => resolve(FALLBACK),
      { timeout: 8000, maximumAge: 3_600_000 },
    );
  });
}

async function load(): Promise<Forecast> {
  const where = await position();
  const q = new URLSearchParams({
    latitude: where.lat.toFixed(3),
    longitude: where.lon.toFixed(3),
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day",
    hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "6",
  });
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!r.ok) throw new Error("weather");
  const j = await r.json();
  const c = j.current;
  return {
    at: Date.now(),
    place: where.name,
    temp: c.temperature_2m,
    feels: c.apparent_temperature,
    code: c.weather_code,
    isDay: c.is_day === 1,
    wind: c.wind_speed_10m,
    humidity: c.relative_humidity_2m,
    days: j.daily.time.map((date: string, i: number) => ({
      date,
      code: j.daily.weather_code[i],
      hi: j.daily.temperature_2m_max[i],
      lo: j.daily.temperature_2m_min[i],
      rain: j.daily.precipitation_probability_max[i] ?? 0,
    })),
    hours: j.hourly.time.map((time: string, i: number) => ({
      time,
      code: j.hourly.weather_code[i],
      temp: j.hourly.temperature_2m[i],
      rain: j.hourly.precipitation_probability[i] ?? 0,
      day: j.hourly.is_day[i] === 1,
    })),
  };
}

export function Weather() {
  const [f, setF] = useState<Forecast | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    try {
      const s = localStorage.getItem(KEY);
      if (s) {
        const cached = JSON.parse(s) as Forecast;
        if (Date.now() - cached.at < TTL) {
          setF(cached);
          return;
        }
        setF(cached); // show stale data while refreshing
      }
    } catch {}
    load()
      .then((x) => {
        if (!live) return;
        setF(x);
        setFailed(false);
        try {
          localStorage.setItem(KEY, JSON.stringify(x));
        } catch {}
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);

  if (!f) {
    return (
      <Section title="Weather">
        <p className="text-[13.5px] text-muted">{failed ? "Weather isn’t available right now." : "Loading the forecast…"}</p>
      </Section>
    );
  }

  const here = f.hours.findIndex((h) => h.time >= hourKey());
  const next = f.hours.slice(Math.max(here, 0) + 1, Math.max(here, 0) + 25).filter((_, i) => i % 3 === 2).slice(0, 6);
  const d = describe(f.code);
  const today = f.days[0];

  return (
    <Section title="Weather" action={<span className="flex items-center gap-1 text-[12.5px] text-muted"><MapPin size={12} aria-hidden />{f.place}</span>}>
      <div className="card p-4">
        <div className="flex items-center gap-4">
          <Icon code={f.code} day={f.isDay} size={40} className="text-accent" />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2">
              <span className="num text-[34px] font-semibold leading-none">{Math.round(f.temp)}°</span>
              <span className="text-[14px] text-ink-2">{d.label}</span>
            </div>
            <div className="mt-1 text-[12.5px] text-muted">
              <span className="num">H {Math.round(today.hi)}° · L {Math.round(today.lo)}°</span> · feels {Math.round(f.feels)}°
            </div>
          </div>
          <div className="hidden shrink-0 flex-col gap-1 text-[12.5px] text-muted sm:flex">
            <span className="flex items-center gap-1.5"><Droplets size={13} aria-hidden />{f.humidity}%</span>
            <span className="flex items-center gap-1.5"><Wind size={13} aria-hidden />{Math.round(f.wind)} km/h</span>
          </div>
        </div>

        {next.length > 0 && (
          <div className="mt-4 grid grid-cols-6 gap-1 border-t border-line pt-3">
            {next.map((h) => (
              <div key={h.time} className="flex flex-col items-center gap-1 text-[12px]">
                <span className="num text-muted">{h.time.slice(11, 13)}h</span>
                <Icon code={h.code} day={h.day} size={17} className="text-ink-2" />
                <span className="num font-medium">{Math.round(h.temp)}°</span>
                <span className={cx("num text-[11px]", h.rain >= 40 ? "text-accent" : "text-muted")}>{h.rain}%</span>
              </div>
            ))}
          </div>
        )}

        <ul className="mt-3 flex flex-col border-t border-line pt-1.5">
          {f.days.slice(1).map((x) => (
            <li key={x.date} className="grid grid-cols-[44px_22px_1fr_auto] items-center gap-2 py-1 text-[13px]">
              <span className="text-ink-2">{WD_LONG[new Date(x.date + "T12:00:00").getDay()].slice(0, 3)}</span>
              <Icon code={x.code} size={17} className="text-ink-2" />
              <span className={cx("num text-[11.5px]", x.rain >= 40 ? "text-accent" : "text-muted")}>{x.rain >= 20 ? `${x.rain}% rain` : ""}</span>
              <span className="num">
                <span className="font-medium">{Math.round(x.hi)}°</span> <span className="text-muted">{Math.round(x.lo)}°</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

// Current hour as Open-Meteo writes it (local time, "YYYY-MM-DDTHH:00").
function hourKey() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:00`;
}
