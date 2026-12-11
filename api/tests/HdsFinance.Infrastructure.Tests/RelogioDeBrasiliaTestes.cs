using FluentAssertions;

namespace HdsFinance.Infrastructure.Tests;

public class RelogioDeBrasiliaTestes
{
    [Fact]
    public void De_noite_em_brasilia_ainda_e_hoje_mesmo_que_em_utc_ja_seja_amanha() =>
        TimeZoneInfo.ConvertTime(new DateTimeOffset(2026, 12, 12, 0, 30, 0, TimeSpan.Zero), new RelogioDeBrasilia().LocalTimeZone)
            .DateTime.Should().Be(new DateTime(2026, 12, 11, 21, 30, 0));
}
