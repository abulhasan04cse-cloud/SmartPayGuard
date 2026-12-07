package com.smartpayguard.api;

import com.smartpayguard.service.PaymentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173"})
public class PaymentController {
    private final PaymentService service;

    public PaymentController(PaymentService service) {
        this.service = service;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP", "application", "SmartPayGuard Demo API");
    }

    @GetMapping("/demo/accounts")
    public Object accounts() {
        return service.accounts();
    }

    @GetMapping("/dashboard")
    public Object dashboard(@RequestParam(defaultValue = "abul") String userId) {
        return service.dashboard(userId);
    }

    @GetMapping("/transactions")
    public Object transactions(@RequestParam(defaultValue = "abul") String userId) {
        return service.transactions(userId);
    }

    @PostMapping("/wallet/add")
    public Object addFunds(@Valid @RequestBody AddFundsRequest request) {
        return service.addFunds(request.userId(), request.amount());
    }

    @PostMapping("/payments/transfer")
    public Object transfer(@Valid @RequestBody TransferRequest request) {
        return service.transfer(request.senderId(), request.recipientId(),
                request.amount(), request.note());
    }

    @PostMapping("/payments/merchant")
    public Object merchantPayment(@Valid @RequestBody MerchantPaymentRequest request) {
        return service.merchantPayment(request.senderId(), request.merchantId(),
                request.amount(), request.note());
    }

    @PostMapping("/payments/{transactionId}/verify-otp")
    public Object verifyOtp(@PathVariable String transactionId,
                            @Valid @RequestBody VerifyOtpRequest request) {
        return service.verifyOtp(transactionId, request.userId(), request.otp());
    }

    public record AddFundsRequest(
            @NotBlank String userId,
            @NotNull @DecimalMin("1.00") BigDecimal amount) {}

    public record TransferRequest(
            @NotBlank String senderId,
            @NotBlank String recipientId,
            @NotNull @DecimalMin("1.00") BigDecimal amount,
            String note) {}

    public record MerchantPaymentRequest(
            @NotBlank String senderId,
            @NotBlank String merchantId,
            @NotNull @DecimalMin("1.00") BigDecimal amount,
            String note) {}

    public record VerifyOtpRequest(
            @NotBlank String userId,
            @NotBlank String otp) {}
}
