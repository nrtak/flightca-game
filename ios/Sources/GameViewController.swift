import UIKit
import WebKit

final class GameViewController: UIViewController, WKNavigationDelegate {
    private var webView: WKWebView!
    private var gameDirectory: URL?

    override func loadView() {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.ignoresViewportScaleLimits = false
        configuration.mediaTypesRequiringUserActionForPlayback = []
        webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.scrollView.bounces = false
        webView.scrollView.bouncesZoom = false
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.05, green: 0.11, blue: 0.14, alpha: 1)
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        guard let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web") else {
            let message = UILabel(frame: view.bounds)
            message.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            message.text = "Jet Force could not load. Please reinstall this build."
            message.textColor = .white
            message.textAlignment = .center
            message.numberOfLines = 0
            view.addSubview(message)
            return
        }
        let directory = index.deletingLastPathComponent()
        gameDirectory = directory
        webView.loadFileURL(index, allowingReadAccessTo: directory)
    }

    func pauseGame() {
        webView?.evaluateJavaScript("if (typeof pauseFlight === 'function') pauseFlight();", completionHandler: nil)
    }

    #if targetEnvironment(simulator)
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let marker = ProcessInfo.processInfo.environment["JET_FORCE_LAUNCH_CHECK"] else { return }
        let check = """
        (() => {
            const button = document.getElementById('launch');
            const pilot = document.getElementById('pilotArt');
            return button?.getBoundingClientRect().width > 0 && typeof button.onclick === 'function'
                && pilot?.naturalWidth > 0 && document.getElementById('missionName').innerText.length > 0;
        })()
        """
        webView.evaluateJavaScript(check) { result, error in
            guard error == nil, result as? Bool == true else { return }
            let flag = FileManager.default.temporaryDirectory.appendingPathComponent(marker)
            try? Data("ready".utf8).write(to: flag, options: .atomic)
        }
    }
    #endif

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url, url.isFileURL, let directory = gameDirectory else {
            decisionHandler(.cancel)
            return
        }
        let insideGame = url.standardizedFileURL.path.hasPrefix(directory.standardizedFileURL.path + "/")
        decisionHandler(insideGame ? .allow : .cancel)
    }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    override var prefersStatusBarHidden: Bool { true }

}
