import { useCallback, useEffect, useRef, useState } from "react";
import {
  ScrollView,
  Text,
  View,
  useColorScheme,
  RefreshControl,
} from "react-native";
import * as AC from "@bacons/apple-colors";
import { isLiquidGlassAvailable } from "expo-glass-effect";

interface ClaudeStatus {
  is2x: boolean;
  promoActive: boolean;
  isPeak: boolean;
  isWeekend: boolean;
  peakHours: string;
  promoPeriod: string;
  currentTimeET: string;
  currentTimeUser: string;
  currentDayET: string;
  currentDayUser: string;
  userTimezone: string;
  timestamp: string;
  "2xWindowExpiresInSeconds": number | null;
  "2xWindowExpiresIn": string | null;
  standardWindowExpiresInSeconds: number | null;
  standardWindowExpiresIn: string | null;
}

function formatCountdown(totalSeconds: number): {
  hours: string;
  minutes: string;
  seconds: string;
} {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return {
    hours: String(h).padStart(2, "0"),
    minutes: String(m).padStart(2, "0"),
    seconds: String(s).padStart(2, "0"),
  };
}

function useClaudeStatus() {
  const [status, setStatus] = useState<ClaudeStatus | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const countdownRef = useRef<number | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch("https://isclaude2x.com/json");
      const data: ClaudeStatus = await res.json();
      setStatus(data);

      const seconds = data.is2x
        ? data["2xWindowExpiresInSeconds"]
        : data.standardWindowExpiresInSeconds;
      setCountdown(seconds ? Math.floor(seconds) : null);
    } catch {
      // silent fail
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchStatus();
    setRefreshing(false);
  }, [fetchStatus]);

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 60000);
    return () => clearInterval(interval);
  }, [fetchStatus]);

  useEffect(() => {
    if (countdown === null) return;
    countdownRef.current = countdown;

    const timer = setInterval(() => {
      if (countdownRef.current !== null && countdownRef.current > 0) {
        countdownRef.current -= 1;
        setCountdown(countdownRef.current);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [status]);

  return { status, countdown, refreshing, onRefresh };
}

export default function IndexRoute() {
  const { status, countdown, refreshing, onRefresh } = useClaudeStatus();
  const scheme = useColorScheme();
  const isDark = scheme === "dark";

  if (!status) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: AC.secondaryLabel as any, fontSize: 17 }}>
          Loading...
        </Text>
      </View>
    );
  }

  const is2x = status.is2x;
  const countdownFormatted = countdown !== null ? formatCountdown(countdown) : null;

  const accentColor = is2x ? "#34C759" : "#FF9F0A";
  const statusText = is2x ? "YES" : "NO";
  const subtitleText = is2x ? "2x usage active now" : "Standard usage right now";
  const countdownLabel = is2x ? "2X ENDS IN" : "2X RESUMES IN";

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
      style={{ flex: 1 }}
      contentContainerStyle={{ alignItems: "center", paddingBottom: 60 }}
    >
      {/* Status Badge */}
      <View style={{ marginTop: 40, alignItems: "center" }}>
        <Text
          selectable
          style={{
            fontSize: 96,
            fontWeight: "900",
            color: accentColor,
            letterSpacing: 4,
            textShadowColor: accentColor + "66",
            textShadowOffset: { width: 0, height: 0 },
            textShadowRadius: 30,
          }}
        >
          {statusText}
        </Text>
        <Text
          selectable
          style={{
            fontSize: 17,
            color: AC.secondaryLabel as any,
            marginTop: 4,
          }}
        >
          {subtitleText}
        </Text>
        <Text
          selectable
          style={{
            fontSize: 13,
            color: AC.tertiaryLabel as any,
            marginTop: 4,
          }}
        >
          Peak hours ({status.peakHours})
        </Text>
      </View>

      {/* Countdown */}
      {countdownFormatted && (
        <View style={{ marginTop: 36, alignItems: "center" }}>
          <Text
            style={{
              fontSize: 11,
              fontWeight: "600",
              letterSpacing: 2,
              color: AC.secondaryLabel as any,
              marginBottom: 8,
            }}
          >
            {countdownLabel}
          </Text>
          <View style={{ flexDirection: "row", gap: 4, alignItems: "baseline" }}>
            <CountdownUnit value={countdownFormatted.hours} unit="h" color={accentColor} />
            <CountdownUnit value={countdownFormatted.minutes} unit="m" color={accentColor} />
            <CountdownUnit value={countdownFormatted.seconds} unit="s" color={accentColor} />
          </View>
        </View>
      )}

      {/* Time Cards */}
      <View style={{ marginTop: 36, gap: 12, width: "100%", paddingHorizontal: 20 }}>
        <TimeCard
          label={status.userTimezone.split("/").pop()?.replace("_", " ").toUpperCase() ?? "LOCAL"}
          time={status.currentTimeUser}
          isDark={isDark}
        />
        <TimeCard label="EASTERN" time={status.currentTimeET} isDark={isDark} />
      </View>

      {/* Day info + peak bar */}
      <View style={{ marginTop: 28, alignItems: "center", width: "100%", paddingHorizontal: 20 }}>
        <Text
          selectable
          style={{
            fontSize: 14,
            color: AC.secondaryLabel as any,
            marginBottom: 12,
          }}
        >
          {status.currentDayET} — peak: 8:00 AM–2:00 PM ET
        </Text>
        <PeakBar isPeak={status.isPeak} is2x={is2x} />
      </View>

      {/* Promo info */}
      <View style={{ marginTop: 24, alignItems: "center" }}>
        <Text
          selectable
          style={{
            fontSize: 12,
            color: AC.tertiaryLabel as any,
          }}
        >
          Promotion: {status.promoPeriod}
        </Text>
      </View>
    </ScrollView>
  );
}

function CountdownUnit({
  value,
  unit,
  color,
}: {
  value: string;
  unit: string;
  color: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline" }}>
      <Text
        style={{
          fontSize: 42,
          fontWeight: "700",
          color,
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
      </Text>
      <Text
        style={{
          fontSize: 20,
          fontWeight: "600",
          color,
          marginLeft: 1,
          marginRight: 8,
        }}
      >
        {unit}
      </Text>
    </View>
  );
}

function TimeCard({
  label,
  time,
  isDark,
}: {
  label: string;
  time: string;
  isDark: boolean;
}) {
  return (
    <View
      style={{
        borderRadius: 14,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: (isDark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)") as any,
        padding: 16,
        alignItems: "center",
        backgroundColor: AC.secondarySystemGroupedBackground as any,
      }}
    >
      <Text
        style={{
          fontSize: 11,
          fontWeight: "600",
          letterSpacing: 2,
          color: AC.secondaryLabel as any,
          marginBottom: 6,
        }}
      >
        {label}
      </Text>
      <Text
        selectable
        style={{
          fontSize: 28,
          fontWeight: "500",
          color: AC.label as any,
          fontVariant: ["tabular-nums"],
        }}
      >
        {time}
      </Text>
    </View>
  );
}

function PeakBar({ isPeak, is2x }: { isPeak: boolean; is2x: boolean }) {
  return (
    <View style={{ width: "100%" }}>
      <View
        style={{
          height: 10,
          borderRadius: 5,
          flexDirection: "row",
          overflow: "hidden",
        }}
      >
        {/* 2x portion (before peak) - green */}
        <View
          style={{
            flex: 8,
            backgroundColor: "#34C759",
          }}
        />
        {/* Peak/standard portion - orange */}
        <View
          style={{
            flex: 6,
            backgroundColor: "#FF9F0A",
          }}
        />
        {/* 2x portion (after peak) - green */}
        <View
          style={{
            flex: 10,
            backgroundColor: "#34C759",
          }}
        />
      </View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          marginTop: 6,
        }}
      >
        <Text style={{ fontSize: 11, color: AC.tertiaryLabel as any }}>
          8:00 AM
        </Text>
        <Text style={{ fontSize: 11, color: AC.tertiaryLabel as any }}>
          2:00 PM
        </Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "center",
          gap: 16,
          marginTop: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: "#34C759",
            }}
          />
          <Text style={{ fontSize: 12, color: AC.secondaryLabel as any }}>
            2x usage
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: "#FF9F0A",
            }}
          />
          <Text style={{ fontSize: 12, color: AC.secondaryLabel as any }}>
            Standard
          </Text>
        </View>
      </View>
    </View>
  );
}
