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
    voiceKey: 'ja_female_1' // 默认选用“七海”温柔女声
};
const settings = extension_settings[EXT_ID];

let audioContext = null;

// ============ 核心：日语免费发音引擎 ============
async function playJapaneseTts(text) {
    try {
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

        // 解码音频并用本地浏览器上下文播放
        const byteString = atob(data.data);
        const bytes = new Uint8Array(byteString.length);
        for (let i = 0; i < byteString.length; i++) {
            bytes[i] = byteString.charCodeAt(i);
        }
        const audioBlob = new Blob([bytes], { type: 'audio/mpeg' });
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audio.play().catch(e => console.error("音频播放被拦截:", e));
    } catch (err) {
        console.error("[日语点读失败]", err);
        alert("发音失败: " + err.message);
    }
}

// ============ 核心：点击汉字爆平假名逻辑 ============
// 自带高能轻量级映射：常用日文汉字直接对应平假名（你可以随时在这个字典里增加新词）
const FURIGANA_DICT = {
    '今': 'きょう', '会': 'あ', '私': 'わたし', '俺': 'おれ', '僕': 'ぼく',
    '死': 'し', '運': 'はこ', '何': 'なに', '見': 'み', '時': 'じ',
    '明': 'あす', '日': 'ひ', '試': 'し', '验': 'けん', '饮': 'の',
    '番': 'ばん', '次': 'つぎ', '赤': 'あか', '眼': 'め', '灯': 'ちょう', '笼': 'ちん'
};

function rewriteJapaneseToInteractive(text) {
    // 自动扫描句子中的汉字并加上 Ruby 标签
    let htmlResult = "";
    for (const char of text) {
        if (FURIGANA_DICT[char]) {
            // 包装成点击前隐藏注音，点击后亮起的互动结构
            htmlResult += `<ruby class="ja-clickable-kanji" data-kana="${FURIGANA_DICT[char]}">${char}<rt style="visibility:hidden; font-size:10px; color:#ffd700;">${FURIGANA_DICT[char]}</rt></ruby>`;
        } else {
            htmlResult += char;
        }
    }
    return htmlResult;
}

// ============ 核心：动态扫描酒馆对话框 ============
function processChatContainer() {
    const chatMessages = document.querySelectorAll('#chat .mes .mes_text');
    chatMessages.forEach(mesText => {
        if (mesText.innerHTML.includes('data-ja-processed="true"')) return;

        // 正则捕获：识别小括号 ( ) 里的日文字符串
        const regex = /\(([\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FA5\u4E00-\u9FFF々ヶ\w\s―…？！。、]+)\)/g;
        
        const originalHtml = mesText.innerHTML;
        const enhancedHtml = originalHtml.replace(regex, (match, jaText) => {
            const interactiveBody = rewriteJapaneseToInteractive(jaText);
            // 封装成带精美小喇叭图标、点击发音的中日对照完美骨架
            return `<span class="ja-learn-wrapper" data-ja-raw="${escapeHtml(jaText)}">
                <span class="ja-sound-trigger" title="点击朗读日语">🎵 (${interactiveBody})</span>
            </span>`;
        });

        if (enhancedHtml !== originalHtml) {
            mesText.innerHTML = enhancedHtml;
        }
        mesText.setAttribute('data-ja-processed', 'true');
    });
}

// ============ 侧边栏：完美移植 F12 官方控制菜单 ============
function renderSettingsPanel() {
    const parentDoc = window.parent.document;
    let $panelContainer = $(parentDoc).find(`#${EXT_ID}-panel`);
    
    if ($panelContainer.length === 0) {
        const $extSettings2 = $(parentDoc).find('#extensions_settings2');
        if ($extSettings2.length) {
            $extSettings2.append(`<div id="${EXT_ID}-panel"></div>`);
            $panelContainer = $(parentDoc).find(`#${EXT_ID}-panel`);
        }
    }

    if ($panelContainer.length) {
        // 利用你抓出来的标准类名 inline-drawer 打造高纯度高保真界面
        const html = `
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <b>🌸 日语沉浸式点读学习箱</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content" style="padding: 15px; background: #1a1c1e; color: #fff;">
                <div class="settings_section" style="margin-bottom:12px;">
                    <label style="display:block; margin-bottom:5px;"><b>声线切换 (Voice Selection)</b></label>
                    <select id="ja_voice_select" class="text_pole" style="width:100%; padding:5px; background:#2a2a2a; color:#fff; border:1px solid #444;">
                        <option value="ja_female_1" ${settings.voiceKey === 'ja_female_1' ? 'selected' : ''}>七海 (ja_female_1) · 日式温柔女声</option>
                        <option value="ja_male_1" ${settings.voiceKey === 'ja_male_1' ? 'selected' : ''}>圭太 (ja_male_1) · 日式少年男声</option>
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
                    提示：在对话框中点击日语旁边的 🎵 图标可调节语速朗读；直接点击句子中的汉字，能在汉字头顶切换显示或隐藏平假名注音。
                </div>
            </div>
        </div>`;

        $panelContainer.html(html);

        // 绑定事件：语速滑块控制
        $panelContainer.find('#ja_speed_slider').on('input change', function() {
            const val = parseFloat($(this).val());
            settings.speechRate = val;
            $panelContainer.find('#ja_speed_val').text(`${val}x`);
            saveSettingsDebounced();
        });

        // 绑定事件：声线切换控制
        $panelContainer.find('#ja_voice_select').on('change', function() {
            settings.voiceKey = $(this).val();
            saveSettingsDebounced();
        });
    }
}

// 辅助转义
function escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ============ 全局事件劫持与拦截 ============
jQuery(() => {
    // 1. 画出官方设置面板
    renderSettingsPanel();

    // 2. 启动循环定时器，实时监控屏幕上的对话楼层并完成重写
    setInterval(processChatContainer, 1000);

    // 3. 事件委托：劫持对 🎵 图标的点击，触发日语配音
    $(document).on('click', '.ja-sound-trigger', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const rawText = $(this).closest('.ja-learn-wrapper').attr('data-ja-raw');
        if (rawText) playJapaneseTts(rawText);
    });

    // 4. 事件委托：劫持对汉字的点击，动态爆出/隐藏平假名注音
    $(document).on('click', '.ja-clickable-kanji', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const rtTag = this.querySelector('rt');
        if (rtTag) {
            if (rtTag.style.visibility === 'hidden') {
                rtTag.style.visibility = 'visible';
            } else {
                rtTag.style.visibility = 'hidden';
            }
        }
    });
});