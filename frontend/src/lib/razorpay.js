let razorpayScriptPromise = null;

export function loadRazorpayScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Razorpay Checkout can only run in a browser."));
  }
  if (window.Razorpay) {
    return Promise.resolve(true);
  }
  if (!razorpayScriptPromise) {
    razorpayScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => {
        razorpayScriptPromise = null;
        reject(new Error("Failed to load Razorpay Checkout. Check your internet connection."));
      };
      document.body.appendChild(script);
    });
  }
  return razorpayScriptPromise;
}

export async function openRazorpayCheckout({
  keyId,
  orderId,
  amount,
  currency = "INR",
  name = "Investors Buddy",
  description,
  prefill = {},
  notes = {},
  onSuccess,
  onDismiss,
}) {
  await loadRazorpayScript();

  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: keyId,
      amount,
      currency,
      name,
      description,
      order_id: orderId,
      prefill,
      notes,
      theme: {
        color: "#4f46e5",
      },
      modal: {
        ondismiss: () => {
          onDismiss?.();
          resolve({ dismissed: true });
        },
      },
      handler: async (response) => {
        try {
          if (typeof onSuccess === "function") {
            await onSuccess(response);
          }
          resolve({ dismissed: false, response });
        } catch (err) {
          reject(err);
        }
      },
    });

    rzp.on("payment.failed", (failure) => {
      const desc =
        failure?.error?.description ||
        failure?.error?.reason ||
        "Payment failed. Please try again.";
      reject(new Error(desc));
    });

    rzp.open();
  });
}
