package vn.tudienyhct.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.appopen.AppOpenAd;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

/**
 * Mở trang tudienyhct.io.vn toàn màn hình. Nội dung, dữ liệu trên máy và đăng nhập giữ nguyên như bản cũ.
 * Trước khi mở trang, có thể hiện một quảng cáo "mở ứng dụng" của AdMob:
 *  - bỏ qua 2 lần mở đầu tiên sau khi cài;
 *  - cách nhau ít nhất 1 giờ;
 *  - không hiện khi mở từ một liên kết hoặc khi mất mạng;
 *  - chờ tối đa vài giây; không có quảng cáo thì vào app ngay.
 */
public class LauncherActivity extends com.google.androidbrowserhelper.trusted.LauncherActivity {
    private static final String TAG = "YhctAds";
    private static final int FREE_LAUNCHES = 2;
    private static final long MIN_GAP_MS = 60 * 60 * 1000L;
    private static final long WAIT_MS = 4000L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable giveUp = () -> openApp("het gio cho");
    private boolean opened = false;    // đã mở trang
    private boolean showing = false;   // quảng cáo hoặc bảng xin đồng ý đang hiện
    private boolean resumed = false;

    /** Lớp cha gọi hàm này trong onCreate: trả về false thì chưa mở trang, chờ gọi launchTwa(). */
    @Override
    protected boolean shouldLaunchImmediately() {
        if (!mayShowAd()) { opened = true; return true; }
        handler.postDelayed(giveUp, WAIT_MS);
        handler.post(this::startAds);
        return false;
    }

    private SharedPreferences prefs() { return getSharedPreferences("yhct_ads", Context.MODE_PRIVATE); }

    private boolean mayShowAd() {
        Intent i = getIntent();
        if (i != null && i.getData() != null) return false;
        int n = prefs().getInt("launches", 0) + 1;
        prefs().edit().putInt("launches", n).apply();
        if (n <= FREE_LAUNCHES && !BuildConfig.DEBUG) return false;
        long since = System.currentTimeMillis() - prefs().getLong("last", 0);
        if (since >= 0 && since < MIN_GAP_MS && !BuildConfig.DEBUG) return false;
        return online();
    }

    private boolean online() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) return false;
        NetworkCapabilities c = cm.getNetworkCapabilities(cm.getActiveNetwork());
        return c != null && c.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
    }

    private void startAds() {
        if (opened || isFinishing()) return;
        ConsentInformation info = UserMessagingPlatform.getConsentInformation(this);
        info.requestConsentInfoUpdate(this, new ConsentRequestParameters.Builder().build(), () -> {
            if (opened || isFinishing()) return;
            if (info.getConsentStatus() == ConsentInformation.ConsentStatus.REQUIRED) {
                // Chỉ ở nơi luật yêu cầu (ví dụ châu Âu): hỏi đồng ý, rồi vào app
                showing = true;
                handler.removeCallbacks(giveUp);
                UserMessagingPlatform.loadAndShowConsentFormIfRequired(this, e -> { showing = false; openApp("xong bang dong y"); });
            } else load(info);
        }, e -> { Log.w(TAG, "consent: " + e.getMessage()); load(info); });
    }

    private void load(ConsentInformation info) {
        if (opened || isFinishing()) return;
        if (!info.canRequestAds()) { openApp("chua duoc phep xin quang cao"); return; }
        MobileAds.setRequestConfiguration(new RequestConfiguration.Builder()
                .setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_G).build());
        Context app = getApplicationContext();
        new Thread(() -> MobileAds.initialize(app, s -> { })).start();
        AppOpenAd.load(app, getString(R.string.admob_app_open_unit), new AdRequest.Builder().build(), new AppOpenAd.AppOpenAdLoadCallback() {
            @Override public void onAdLoaded(AppOpenAd ad) { show(ad); }
            @Override public void onAdFailedToLoad(LoadAdError e) { openApp("khong co quang cao: " + e.getCode() + " " + e.getMessage()); }
        });
    }

    private void show(AppOpenAd ad) {
        if (opened || isFinishing()) return;
        if (!resumed) { openApp("nguoi dung da roi app"); return; }
        showing = true;
        handler.removeCallbacks(giveUp);
        ad.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override public void onAdShowedFullScreenContent() {
                Log.i(TAG, "da hien quang cao");
                prefs().edit().putLong("last", System.currentTimeMillis()).apply();
            }
            @Override public void onAdDismissedFullScreenContent() { showing = false; openApp("dong quang cao"); }
            @Override public void onAdFailedToShowFullScreenContent(AdError e) { showing = false; openApp("khong hien duoc: " + e.getMessage()); }
        });
        ad.show(this);
    }

    private void openApp(String why) {
        if (opened || showing) return;
        opened = true;
        handler.removeCallbacks(giveUp);
        Log.i(TAG, "mo trang: " + why);
        if (!isFinishing() && !isDestroyed()) launchTwa();
    }

    @Override protected void onResume() { super.onResume(); resumed = true; }
    @Override protected void onPause() { resumed = false; super.onPause(); }
    @Override protected void onDestroy() { handler.removeCallbacksAndMessages(null); super.onDestroy(); }
}
