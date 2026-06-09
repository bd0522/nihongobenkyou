"use strict";

import { extension_settings } from "../../../extensions.js";
import { saveSettingsDebounced } from "../../../../script.js";

// ============ 常量与全局配置 ============
const EXT_ID = "st-japanese-learn-lock";
const FREE_V1_URL = 'https://edgetts.velure.codes';

// 初始化酒馆设置缓存
extension_settings[EXT_ID] = extension_settings[EXT_ID] || {
    enabled: true,
    speechRate: 1.0,
    voiceKey: 'ja_female_1'
};
const settings = extension_settings[EXT_ID];

// ============ 免费日语发音引擎 ============
async function playJapaneseTts(text) {
    try {
        console.log("[日语沉浸式点读] 正在尝试合成语音:", text);
        const requestBody = {
            voiceKey: settings.voiceKey,
            text: String(text).trim(),
            speed: Number(settings.speechRate) || 1.0,
            uid: 'xb_ja_learn_' + Date.now(),
            reqid: `ja_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
        };

        const res = await fetch(FREE_V1_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody),
        });

        if (!res.ok) throw new Error(`语音服务器响应失败: ${res.status}`);
        const data = await res.json();
        if (data.code !== 3000) throw new Error(data.message || '语音合成失败');

        const byteString = atob(data.data);
        const bytes = new Uint8Array(byteString.length);
        for (let i = 0; i < byteString.length; i++) {
            bytes[i] = byteString.charCodeAt(i);
        }
        const audioBlob = new Blob([bytes], { type: 'audio/mpeg' });
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        
        // 强制解除浏览器可能存在的对首次音频播放的拦截
        const playPromise = audio.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                console.error("[音频播放拦截] 浏览器需要用户交互才能播放声音:", error);
                toastr?.info?.("请点击一下网页任意空白处，再点击小喇叭发音哦！");
            });
        }
    } catch (err) {
        console.error("[日语点读失败]", err);
        toastr?.error?.("发音请求失败，请检查网络或稍后再试");
    }
}

// ============ 点击汉字爆平假名映射字典 ============
// 优先保障学校文法、官方辞典标准对应的平假名振假名
const FURIGANA_DICT = {
    '今': 'きょう', '会': 'あ', '私': 'わたし', '俺': 'おれ', '僕': 'ぼく',
    '死': 'し', '运': 'はこ', '何': 'なに', '见': 'み', '时': 'じ',
    '明': 'あす', '日': 'ひ', '试': 'し', '验': 'けん', '饮': 'の',
    '番': 'ばん', '次': 'つぎ', '赤': 'あか', '眼': 'め', '灯': 'ちょう', '笼': 'ちん'
};

function rewriteJapaneseToInteractive(text) {
    let htmlResult = "";
    for (const char of text) {
        if (FURIGANA_DICT[char]) {
            htmlResult += `<ruby class="ja-clickable-kanji" style="cursor:pointer;" data-kana="${FURIGANA_DICT[char]}">${char}<rt style="visibility:hidden; font-size:10px; color:#ffd700; user-select:none;">${FURIGANA_DICT[char]}</rt></ruby>`;
        } else {
            htmlResult += char;
        }
    }
    return htmlResult;
}

// ============ 动态扫描与重写聊天框 ============
function processChatContainer() {
    // 兼容旧版酒馆的 #chat 容器和可能发生改变的新版选择器
    const chatMessages = document.querySelectorAll('.mes .mes_text');
    chatMessages.forEach(mesText => {
        if (mesText.hasAttribute('data-ja-processed')) return;

        // 标准捕获规则：扫描带有小括号 ( ) 或者是全局日文标点的字符块
        const regex = /\(([\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FA5\u4E00-\u9FFF々ヶ\w\s―…？！。、]+)\)/g;
        const originalHtml = mesText.innerHTML;
        
        const enhancedHtml = originalHtml.replace(regex, (match, jaText) => {
            const interactiveBody = rewriteJapaneseToInteractive(jaText);
            // 完美集成小喇叭 🎵 图标与点击发音的专属样式
            return `<span class="ja-learn-wrapper" data-ja-raw="${escapeHtml(jaText)}" style="display:inline-block; margin:0 2px;">
                <span class="ja-sound-trigger" style="cursor:pointer; color:#ffd700; font-weight:bold; padding:0 2px;" title="点击朗读这段日语">🎵</span>(${interactiveBody})
            </span>`;
        });

        if (enhancedHtml !== originalHtml) {
            mesText.innerHTML = enhancedHtml;
        }
        mesText.setAttribute('data-ja-processed', 'true');
    });
}

function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ============ 侧边栏：纯 JS 动态构建官方原生皮肤按钮 ============
function injectSettingsPanelDirectly() {
    const settingsContainer = document.querySelector("#extensions_settings");
    if (!settingsContainer) {
        // 兜底策略：如果因为加载延迟没找到，1秒后重新寻找
        setTimeout(injectSettingsPanelDirectly, 1000);
        return;
    }

    // 如果已经存在了，不重复画
    if (document.getElementById(`${EXT_ID}-injected-ui`)) return;

    const panelDiv = document.createElement('div');
    panelDiv.id = `${EXT_ID}-injected-ui`;
    panelDiv.className = "inline-drawer";

    // 完美契合你用 F12 抓出来的酒馆原生大皮肤（inline-drawer 框架）
    panelDiv.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>🌸 日语沉浸式点读学习箱</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down interactable" role="button" tabindex="0"></div>
        </div>
        <div class="inline-drawer-content" style="padding: 15px; background: #1a1c1e; color: #fff; display:none;">
            <div class="settings_section" style="margin-bottom:12px;">
                <label style="display:block; margin-bottom:5px;"><b>声线切换 (Voice Selection)</b></label>
                <select id="ja_voice_select" class="text_pole" style="width:100%; padding:5px; background:#2a2a2a; color:#fff; border:1px solid #444;">
                    <option value="ja_female_1">七海 (ja_female_1) · 日式温柔女声</option>
                    <option value="ja_male_1">圭太 (ja_male_1) · 日式少年男声</option>
                </select>
            </div>
            <div class="settings_section">
                <label style="display:flex; justify-content:space-between; margin-bottom:5px;">
                    <span><b>语速控制 (Speech Rate)</b></span>
                    <span id="ja_speed_val" style="color:#ffd700; font-family:monospace;">${settings.speechRate}x</span>
                </label>
                <input type="range" id="ja_speed_slider" min="0.5" max="2.0" step="0.1" value="${settings.speechRate}" style="width:100%; accent-color:#ffd700;">
            </div>
            <div style="font-size:11px; opacity:0.6; margin-top:12px; line-height:1.4;">
                提示：在对话框中点击日语前方的 🎵 图标即可朗读；直接点击句子中的汉字，能在汉字头顶切换显示或隐藏平假名注音。
            </div>
        </div>
    `;

    settingsContainer.appendChild(panelDiv);

    // 激活酒馆官方自带的抽屉式折叠菜单动画
    const $panel = jQuery(panelDiv);
    $panel.find('.inline-drawer-toggle').on('click', function() {
        const content = $panel.find('.inline-drawer-content');
        const icon = $panel.find('.inline-drawer-icon');
        content.slideToggle(200);
        icon.toggleClass('fa-circle-chevron-down down fa-circle-chevron-up up');
    });

    // 绑定设置项的初始化数值
    $panel.find('#ja_voice_select').val(settings.voiceKey);

    // 监听语速变化
    $panel.find('#ja_speed_slider').on('input change', function() {
        const val = parseFloat(jQuery(this).val());
        settings.speechRate = val;
        $panel.find('#ja_speed_val').text(`${val}x`);
        saveSettingsDebounced();
    });

    // 监听声线切换
    $panel.find('#ja_voice_select').on('change', function() {
        settings.voiceKey = jQuery(this).val();
        saveSettingsDebounced();
    });
}

// ============ 页面就绪：核心事件全局劫持绑定 ============
jQuery(() => {
    console.log("[日语沉浸式点读学习箱] 插件核心引擎开始点火...");
    
    // 1. 动态注入有名字的标准官方皮肤按钮
    injectSettingsPanelDirectly();

    // 2. 强力开启循环扫描，每秒去重写并绑定聊天楼层里的日文字符
    setInterval(processChatContainer, 1000);

    // 3. 核心：全局点击事件劫持，点亮 🎵 图标触发免费 TTS 发音
    jQuery(document).on('click', '.ja-sound-trigger', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const rawText = jQuery(this).closest('.ja-learn-wrapper').attr('data-ja-raw');
        if (rawText) {
            playJapaneseTts(rawText);
        }
    });

    // 4. 核心：全局点击事件劫持，实现点击日文汉字爆出/隐藏平假名注音
    jQuery(document).on('click', '.ja-clickable-kanji', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const rtTag = this.querySelector('rt');
        if (rtTag) {
            rtTag.style.visibility = rtTag.style.visibility === 'hidden' ? 'visible' : 'hidden';
        }
    });
});