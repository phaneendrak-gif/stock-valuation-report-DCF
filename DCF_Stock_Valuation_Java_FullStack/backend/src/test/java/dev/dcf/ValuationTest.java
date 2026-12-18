package dev.dcf;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static dev.dcf.Valuation.*;

class ValuationTest {
    private Inputs example(double growth, double shares) {
        return new Inputs("Demo",100,0,growth,10,8,25,0,40,90,shares,80);
    }

    @Test void flatPerpetuity() {
        var r = calculate(example(0,10));
        assertEquals(5,r.years().size());
        assertEquals(100/1.1,r.years().getFirst().pv(),1e-8);
        assertEquals(1000,r.enterprise(),1e-8);
        assertEquals(95,r.perShare(),1e-8);
        assertEquals(18.75,r.upside(),1e-8);
    }

    @Test void taxShieldAndGrid() {
        var r = calculate(new Inputs("Test",100,5,3,13,8,25,30,0,0,10,90));
        assertEquals(10.9,r.wacc(),1e-8);
        assertEquals(25,r.grid().size());
        assertEquals(r.perShare(),r.grid().get(12).value(),1e-8);
        assertTrue(r.grid().get(7).value()>r.perShare());
    }

    @Test void excludesInvalidScenarios() {
        assertNull(calculate(example(9,10)).grid().getFirst().value());
    }

    @Test void rejectsInvalidSpread() {
        assertThrows(IllegalArgumentException.class,()->calculate(example(10,10)));
    }

    @Test void rejectsZeroShares() {
        assertThrows(IllegalArgumentException.class,()->calculate(example(2,0)));
    }
}
