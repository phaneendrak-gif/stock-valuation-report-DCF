package dev.dcf;

import java.util.*;
import java.util.stream.IntStream;

public final class Valuation {
    public record Inputs(String company, double fcf, double growth, double terminal,
                         double equityCost, double debtCost, double tax, double debtWeight,
                         double cash, double debt, double shares, double price) {}
    public record Year(int year, double flow, double pv) {}
    public record Scenario(double rate, double growth, Double value) {}
    public record Report(Inputs inputs, double wacc, List<Year> years, double forecastPV,
                         double terminalValue, double terminalPV, double enterprise,
                         double equity, double perShare, double upside, List<Scenario> grid) {}

    private static void check(String name, double x, double min, double max) {
        if (!Double.isFinite(x) || x < min || x > max)
            throw new IllegalArgumentException(name + " must be between " + min + " and " + max);
    }

    public static Report calculate(Inputs i) {
        if (i.company == null || i.company.isBlank() || i.company.length() > 80)
            throw new IllegalArgumentException("Enter a company name (1–80 characters).");
        check("Cash flow", i.fcf, .0001, 1e10);
        check("Growth", i.growth, -99, 100);
        check("Terminal growth", i.terminal, -20, 30);
        check("Cost of equity", i.equityCost, 0, 100);
        check("Cost of debt", i.debtCost, 0, 100);
        check("Tax", i.tax, 0, 100);
        check("Debt weight", i.debtWeight, 0, 100);
        check("Cash", i.cash, 0, 1e10);
        check("Debt", i.debt, 0, 1e10);
        check("Shares", i.shares, .0001, 1e10);
        check("Price", i.price, .0001, 1e10);

        double weight = i.debtWeight / 100;
        double rate = (1-weight)*i.equityCost + weight*i.debtCost*(1-i.tax/100);
        if (!valid(rate, i.terminal))
            throw new IllegalArgumentException("Use a positive WACC at least 0.01 percentage points above terminal growth.");
        List<Year> years = forecast(i, rate);
        double pv = years.stream().mapToDouble(Year::pv).sum();
        double tv = terminal(years, rate, i.terminal);
        double discounted = tv / Math.pow(1 + rate/100, 5);
        double ev = pv + discounted;
        double equity = ev + i.cash - i.debt;
        double fair = equity / i.shares;
        List<Scenario> grid = new ArrayList<>();
        for (int r = -2; r <= 2; r++) {
            double w = rate + r;
            for (int c = -2; c <= 2; c++) {
                double g = i.terminal + c * .5;
                Double value = null;
                if (valid(w, g)) {
                    var flows = forecast(i, w);
                    double total = flows.stream().mapToDouble(Year::pv).sum()
                        + terminal(flows, w, g) / Math.pow(1+w/100, 5);
                    value = (total + i.cash - i.debt) / i.shares;
                }
                grid.add(new Scenario(w, g, value));
            }
        }
        return new Report(i, rate, years, pv, tv, discounted, ev, equity, fair,
                          (fair/i.price-1)*100, grid);
    }

    private static boolean valid(double rate, double g) {
        return rate > 0 && rate - g >= .01 - 1e-12;
    }

    private static List<Year> forecast(Inputs i, double rate) {
        return IntStream.rangeClosed(1, 5).mapToObj(n -> {
            double flow = i.fcf * Math.pow(1+i.growth/100, n);
            return new Year(n, flow, flow / Math.pow(1+rate/100, n));
        }).toList();
    }

    private static double terminal(List<Year> years, double rate, double growth) {
        return years.getLast().flow * (100+growth) / (rate-growth);
    }
}
