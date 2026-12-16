namespace RentalCars.Api.Options
{
    // Webhook ngân hàng (định dạng SePay). ApiKey rỗng nghĩa là chưa bật nhận webhook.
    // AllowSimulation chỉ bật ở môi trường demo/phát triển: cho phép bấm "giả lập tiền về".
    public class BankWebhookOptions
    {
        public string ApiKey { get; set; } = "";
        public bool AllowSimulation { get; set; }
    }
}
