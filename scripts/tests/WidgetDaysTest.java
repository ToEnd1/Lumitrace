package com.moe.countdown;

import java.util.Calendar;
import java.util.TimeZone;

public class WidgetDaysTest {
    private static int passed = 0;

    private static Calendar at(int year, int month, int day) {
        Calendar c = Calendar.getInstance();
        c.clear();
        c.set(year, month - 1, day);
        return c;
    }

    private static void check(String name, boolean condition, WidgetDays.Value value) {
        if (!condition) {
            String actual = value == null ? "null" : value.label + " " + value.days + " " + value.sub;
            throw new AssertionError(name + " -> " + actual);
        }
        passed++;
        System.out.println("  ok  " + name);
    }

    private static WidgetDays.Value value(String base, String target, String type, String repeat,
                                          int everyN, String[] lunar, Calendar now) {
        return WidgetDays.resolve(base, target, type, repeat, everyN, lunar, now);
    }

    public static void main(String[] args) {
        TimeZone.setDefault(TimeZone.getTimeZone("Asia/Shanghai"));
        Calendar now = at(2026, 12, 27);
        WidgetDays.Value v = value("2026-12-30", "2026-12-30", "down", "none", 0, null, now);
        check("普通倒数跨天重算", v != null && v.days == 3 && "还有".equals(v.label)
                && "2026年12月30日 周三".equals(v.sub), v);
        v = value("2026-12-20", "2026-12-20", "down", "none", 0, null, now);
        check("普通日子过去后累计", v != null && v.days == 7 && "已经".equals(v.label), v);
        v = value("2026-12-20", "2026-12-20", "up", "none", 0, null, now);
        check("正向纪念日累计", v != null && v.days == 7 && "已经".equals(v.label), v);
        v = value("2025-12-27", "2026-12-27", "down", "year", 0, null, now);
        check("每年日子当天", v != null && v.days == 0 && "今天".equals(v.label), v);
        v = value("2025-12-27", "2026-12-27", "down", "year", 0, null, at(2026, 12, 28));
        check("每年日子过后滚到下一年", v != null && v.days == 364 && "还有".equals(v.label)
                && v.sub.startsWith("2027年12月27日"), v);
        v = value("2024-02-29", "2027-02-28", "down", "year", 0, null, at(2027, 2, 10));
        check("二月二十九平年 clamp", v != null && v.days == 18 && v.sub.startsWith("2027年2月28日"), v);
        v = value("2026-01-31", "2027-02-28", "down", "month", 0, null, at(2027, 2, 28));
        check("每月三十一日当月 clamp", v != null && v.days == 0 && "今天".equals(v.label), v);
        v = value("2026-12-25", "2027-01-01", "down", "week", 0, null, now);
        check("每周日子滚到下一周", v != null && v.days == 5 && v.sub.startsWith("2027年1月1日"), v);
        v = value("2026-12-01", "2026-12-21", "down", "every_n", 10, null, now);
        check("每 N 天锚点不漂移", v != null && v.days == 4 && v.sub.startsWith("2026年12月31日"), v);
        v = value("2026-01-01", "2026-12-27", "down", "lunar_year", 0,
                new String[]{"2026-12-27", "2027-01-15"}, at(2026, 12, 28));
        check("农历日子使用预算目标", v != null && v.days == 18 && v.sub.startsWith("2027年1月15日"), v);
        v = value("2026-02-30", null, "down", "none", 0, null, now);
        check("非法日期回退旧快照", v == null, v);
        System.out.println("结果：" + passed + " 通过 / 0 失败");
    }
}
