package com.smartpayguard.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

@Service
public class PaymentService {
    private final Map<String, Account> accounts = new ConcurrentHashMap<>();
    private final List<Tx> ledger = new CopyOnWriteArrayList<>();
    private final Map<String, PendingPayment> pending = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    public PaymentService() {
        accounts.put("abul", new Account("abul", "Abul Hasan", "USER", new BigDecimal("25000.00")));
        accounts.put("sara", new Account("sara", "Sara Khan", "USER", new BigDecimal("12000.00")));
        accounts.put("rahul", new Account("rahul", "Rahul Kumar", "USER", new BigDecimal("8000.00")));
        accounts.put("merchant01", new Account("merchant01", "TechMart Store", "MERCHANT", new BigDecimal("50000.00")));
    }

    public synchronized List<Map<String, Object>> accounts() {
        return accounts.values().stream().map(this::accountView).toList();
    }

    public synchronized Map<String, Object> dashboard(String userId) {
        Account account = requireAccount(userId);
        List<Tx> own = ledger.stream()
                .filter(t -> t.senderId.equals(userId) || t.recipientId.equals(userId))
                .toList();
        long successful = own.stream().filter(t -> "SUCCESS".equals(t.status)).count();
        long pendingCount = own.stream().filter(t -> "PENDING_OTP".equals(t.status)).count();
        BigDecimal totalSent = own.stream()
                .filter(t -> t.senderId.equals(userId) && "SUCCESS".equals(t.status))
                .map(t -> t.amount).reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("account", accountView(account));
        result.put("transactionCount", own.size());
        result.put("successfulCount", successful);
        result.put("pendingCount", pendingCount);
        result.put("totalSent", totalSent);
        result.put("recentTransactions", own.stream()
                .sorted(Comparator.comparing((Tx t) -> t.createdAt).reversed())
                .limit(6).map(this::txView).toList());
        result.put("demoMode", true);
        return result;
    }

    public synchronized List<Map<String, Object>> transactions(String userId) {
        requireAccount(userId);
        return ledger.stream()
                .filter(t -> t.senderId.equals(userId) || t.recipientId.equals(userId))
                .sorted(Comparator.comparing((Tx t) -> t.createdAt).reversed())
                .map(this::txView).toList();
    }

    public synchronized Map<String, Object> addFunds(String userId, BigDecimal amount) {
        Account account = requireAccount(userId);
        validateAmount(amount);
        account.balance = account.balance.add(amount);
        Tx tx = new Tx("TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(),
                userId, userId, amount, "WALLET_TOP_UP", "SUCCESS",
                "Demo wallet top-up", Instant.now());
        ledger.add(tx);
        return Map.of("message", "Demo funds added", "balance", account.balance, "transaction", txView(tx));
    }

    public synchronized Map<String, Object> transfer(String senderId, String recipientId,
                                                       BigDecimal amount, String note) {
        return initiate(senderId, recipientId, amount, "P2P_TRANSFER", note);
    }

    public synchronized Map<String, Object> merchantPayment(String senderId, String merchantId,
                                                              BigDecimal amount, String note) {
        Account merchant = requireAccount(merchantId);
        if (!"MERCHANT".equals(merchant.type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected account is not a merchant");
        }
        return initiate(senderId, merchantId, amount, "MERCHANT_PAYMENT", note);
    }

    private Map<String, Object> initiate(String senderId, String recipientId, BigDecimal amount,
                                         String type, String note) {
        Account sender = requireAccount(senderId);
        Account recipient = requireAccount(recipientId);
        if (senderId.equals(recipientId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "You cannot pay your own account");
        }
        validateAmount(amount);
        if (sender.balance.compareTo(amount) < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient demo wallet balance");
        }

        boolean newRecipient = !sender.knownRecipients.contains(recipientId);
        long recentCount = ledger.stream()
                .filter(t -> t.senderId.equals(senderId))
                .filter(t -> t.createdAt.isAfter(Instant.now().minusSeconds(60)))
                .count();
        boolean highAmount = amount.compareTo(new BigDecimal("5000.00")) >= 0;
        boolean velocityRisk = recentCount >= 3;
        boolean otpRequired = highAmount || newRecipient || velocityRisk;

        Tx tx = new Tx("TXN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(),
                senderId, recipientId, amount, type, otpRequired ? "PENDING_OTP" : "SUCCESS",
                note == null || note.isBlank() ? type.replace('_', ' ') : note.trim(), Instant.now());

        if (otpRequired) {
            String otp = String.format("%06d", random.nextInt(1_000_000));
            pending.put(tx.id, new PendingPayment(senderId, recipientId, amount, otp, Instant.now().plusSeconds(300)));
            ledger.add(tx);
            Map<String, Object> response = new LinkedHashMap<>();
            response.put("otpRequired", true);
            response.put("transaction", txView(tx));
            response.put("riskReasons", riskReasons(highAmount, newRecipient, velocityRisk));
            response.put("expiresInSeconds", 300);
            // Demo-only convenience. Never return OTP in a real application.
            response.put("demoOtp", otp);
            response.put("message", "Risk check triggered. Verify the demo OTP to complete payment.");
            return response;
        }

        completePayment(tx);
        ledger.add(tx);
        return Map.of("otpRequired", false, "transaction", txView(tx),
                "message", "Payment completed successfully");
    }

    public synchronized Map<String, Object> verifyOtp(String transactionId, String userId, String otp) {
        PendingPayment challenge = pending.get(transactionId);
        if (challenge == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "OTP challenge not found or already completed");
        }
        if (!challenge.senderId.equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This OTP challenge belongs to another user");
        }
        if (Instant.now().isAfter(challenge.expiresAt)) {
            pending.remove(transactionId);
            updateStatus(transactionId, "EXPIRED");
            throw new ResponseStatusException(HttpStatus.GONE, "OTP expired. Start a new payment.");
        }
        if (!challenge.otp.equals(otp)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Incorrect OTP");
        }

        Tx tx = findTx(transactionId);
        Account sender = requireAccount(challenge.senderId);
        if (sender.balance.compareTo(challenge.amount) < 0) {
            pending.remove(transactionId);
            updateStatus(transactionId, "FAILED");
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient balance at verification time");
        }
        tx.status = "SUCCESS";
        completePayment(tx);
        pending.remove(transactionId);
        return Map.of("message", "OTP verified. Payment completed.", "transaction", txView(tx),
                "balance", sender.balance);
    }

    private void completePayment(Tx tx) {
        Account sender = requireAccount(tx.senderId);
        Account recipient = requireAccount(tx.recipientId);
        if (sender.balance.compareTo(tx.amount) < 0) {
            tx.status = "FAILED";
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Insufficient balance");
        }
        sender.balance = sender.balance.subtract(tx.amount);
        recipient.balance = recipient.balance.add(tx.amount);
        sender.knownRecipients.add(recipient.id);
        tx.status = "SUCCESS";
    }

    private List<String> riskReasons(boolean highAmount, boolean newRecipient, boolean velocityRisk) {
        List<String> reasons = new ArrayList<>();
        if (highAmount) reasons.add("Amount is at or above ₹5,000");
        if (newRecipient) reasons.add("First payment to this recipient");
        if (velocityRisk) reasons.add("Multiple payments within 60 seconds");
        return reasons;
    }

    private void updateStatus(String id, String status) {
        findTx(id).status = status;
    }

    private Tx findTx(String id) {
        return ledger.stream().filter(t -> t.id.equals(id)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
    }

    private Account requireAccount(String id) {
        Account account = accounts.get(id);
        if (account == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Demo account not found: " + id);
        return account;
    }

    private void validateAmount(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0 || amount.scale() > 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid amount with up to 2 decimal places");
        }
    }

    private Map<String, Object> accountView(Account a) {
        return Map.of("id", a.id, "name", a.name, "type", a.type, "balance", a.balance);
    }

    private Map<String, Object> txView(Tx t) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", t.id);
        map.put("senderId", t.senderId);
        map.put("recipientId", t.recipientId);
        map.put("amount", t.amount);
        map.put("type", t.type);
        map.put("status", t.status);
        map.put("note", t.note);
        map.put("createdAt", t.createdAt.toString());
        map.put("direction", t.senderId.equals("abul") ? "OUTGOING" : "INCOMING");
        map.put("counterpartyName", accounts.get(t.senderId.equals("abul") ? t.recipientId : t.senderId).name);
        return map;
    }

    private static class Account {
        final String id;
        final String name;
        final String type;
        BigDecimal balance;
        final Set<String> knownRecipients = ConcurrentHashMap.newKeySet();
        Account(String id, String name, String type, BigDecimal balance) {
            this.id = id; this.name = name; this.type = type; this.balance = balance;
        }
    }

    private static class Tx {
        final String id, senderId, recipientId, type, note;
        final BigDecimal amount;
        String status;
        final Instant createdAt;
        Tx(String id, String senderId, String recipientId, BigDecimal amount,
           String type, String status, String note, Instant createdAt) {
            this.id = id; this.senderId = senderId; this.recipientId = recipientId;
            this.amount = amount; this.type = type; this.status = status;
            this.note = note; this.createdAt = createdAt;
        }
    }

    private record PendingPayment(String senderId, String recipientId, BigDecimal amount,
                                  String otp, Instant expiresAt) {}
}
