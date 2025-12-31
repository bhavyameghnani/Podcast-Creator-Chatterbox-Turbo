import random
import os
import numpy as np
import torch
import gradio as gr
import spaces
from chatterbox.tts_turbo import ChatterboxTurboTTS


device = "mps" if torch.backends.mps.is_available() else "cpu"

MODEL = ChatterboxTurboTTS.from_local(
    "./chatterbox/models/chatterboxturbo",
    device=device
)

EVENT_TAGS = [
    "[clear throat]", "[sigh]", "[shush]", "[cough]", "[groan]",
    "[sniff]", "[gasp]", "[chuckle]", "[laugh]"
]

CUSTOM_CSS = """
.tag-container {
    display: flex !important;
    flex-wrap: wrap !important;
    gap: 8px !important;
    margin-top: 5px !important;
    margin-bottom: 10px !important;
    border: none !important;
    background: transparent !important;
}

.tag-btn {
    min-width: fit-content !important;
    width: auto !important;
    height: 32px !important;
    font-size: 13px !important;
    background: #eef2ff !important;
    border: 1px solid #c7d2fe !important;
    color: #3730a3 !important;
    border-radius: 6px !important;
    padding: 0 10px !important;
    margin: 0 !important;
    box-shadow: none !important;
}

.tag-btn:hover {
    background: #c7d2fe !important;
    transform: translateY(-1px);
}

.host-section {
    background: #fff7ed !important;
    padding: 15px !important;
    border-radius: 8px !important;
    border: 2px solid #fed7aa !important;
}

.speaker-section {
    background: #f0f9ff !important;
    padding: 15px !important;
    border-radius: 8px !important;
    border: 2px solid #bae6fd !important;
}

.section-title {
    font-size: 18px !important;
    font-weight: bold !important;
    margin-bottom: 10px !important;
}
"""

def set_seed(seed: int):
    torch.manual_seed(seed)
    torch.cuda.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    random.seed(seed)
    np.random.seed(seed)

@spaces.GPU
def generate_single_audio(
        text,
        audio_prompt_path,
        temperature,
        seed_num,
        min_p,
        top_p,
        top_k,
        repetition_penalty,
        norm_loudness
):
    if seed_num != 0:
        set_seed(int(seed_num))

    wav = MODEL.generate(
        text,
        audio_prompt_path=audio_prompt_path,
        temperature=temperature,
        min_p=min_p,
        top_p=top_p,
        top_k=int(top_k),
        repetition_penalty=repetition_penalty,
        norm_loudness=norm_loudness,
    )

    return wav.squeeze(0).cpu().numpy()

def generate_podcast(
    host_ref_audio,
    speaker_ref_audio,
    host_text_1, host_text_2, host_text_3, host_text_4, host_text_5,
    speaker_text_1, speaker_text_2, speaker_text_3, speaker_text_4, speaker_text_5,
    temperature,
    seed_num,
    min_p,
    top_p,
    top_k,
    repetition_penalty,
    norm_loudness
):
    """Generate podcast by alternating between host and speaker"""
    
    # Collect all texts into lists
    host_texts = [host_text_1, host_text_2, host_text_3, host_text_4, host_text_5]
    speaker_texts = [speaker_text_1, speaker_text_2, speaker_text_3, speaker_text_4, speaker_text_5]
    
    # Filter out empty texts
    host_segments = [text.strip() for text in host_texts if text and text.strip()]
    speaker_segments = [text.strip() for text in speaker_texts if text and text.strip()]
    
    if not host_segments and not speaker_segments:
        return None, "Please add at least one text segment."
    
    if not host_ref_audio:
        return None, "Please upload a reference audio for the host."
    
    if not speaker_ref_audio:
        return None, "Please upload a reference audio for the speaker."
    
    # Create alternating sequence
    podcast_segments = []
    max_segments = max(len(host_segments), len(speaker_segments))
    
    for i in range(max_segments):
        # Add host segment if available
        if i < len(host_segments):
            podcast_segments.append(("host", host_segments[i]))
        
        # Add speaker segment if available
        if i < len(speaker_segments):
            podcast_segments.append(("speaker", speaker_segments[i]))
    
    # Generate audio for each segment
    combined_audio = []
    
    for role, text in podcast_segments:
        ref_audio = host_ref_audio if role == "host" else speaker_ref_audio
        
        audio = generate_single_audio(
            text,
            ref_audio,
            temperature,
            seed_num,
            min_p,
            top_p,
            top_k,
            repetition_penalty,
            norm_loudness
        )
        
        combined_audio.append(audio)
    
    # Concatenate all audio segments
    final_audio = np.concatenate(combined_audio)
    
    return (MODEL.sr, final_audio), f"Generated podcast with {len(podcast_segments)} segments!"

def add_textbox(current_components):
    """Add a new textbox to the list"""
    new_textbox = gr.Textbox(
        label=f"Segment {len(current_components) + 1}",
        placeholder="Enter text for this segment...",
        max_lines=3
    )
    return current_components + [new_textbox]


with gr.Blocks(title="Podcast Creator") as demo:
    gr.Markdown("# 🎙️ Podcast Creator - Dual Voice Generator")
    gr.Markdown("Create a podcast by alternating between host and speaker. Each segment will be generated in sequence.")
    
    with gr.Row():
        # Host Section (Left)
        with gr.Column(elem_classes=["host-section"]):
            gr.Markdown("### 🟠 HOST")
            
            host_ref_audio = gr.Audio(
                sources=["upload", "microphone"],
                type="filepath",
                label="Host Reference Voice",
                value="https://storage.googleapis.com/chatterbox-demo-samples/samples/chef_stewie.wav"
            )
            
            gr.Markdown("**Host Segments:**")
            
            host_text_1 = gr.Textbox(
                value="Welcome to today's podcast! I'm your host, and we have an exciting topic to discuss.",
                label="Host Segment 1",
                max_lines=3
            )
            host_text_2 = gr.Textbox(
                value="That's a great point! Can you tell us more about that?",
                label="Host Segment 2",
                max_lines=3
            )
            host_text_3 = gr.Textbox(
                value="Fascinating! Our listeners would love to hear more details.",
                label="Host Segment 3",
                max_lines=3
            )
            host_text_4 = gr.Textbox(
                value="Before we wrap up, any final thoughts?",
                label="Host Segment 4",
                max_lines=3
            )
            host_text_5 = gr.Textbox(
                value="Thank you so much for joining us today! That was incredibly insightful.",
                label="Host Segment 5",
                max_lines=3
            )
            
            # host_add_btn = gr.Button("➕ Add Host Segment", size="sm")
        
        # Speaker Section (Right)
        with gr.Column(elem_classes=["speaker-section"]):
            gr.Markdown("### 🔵 SPEAKER")
            
            speaker_ref_audio = gr.Audio(
                sources=["upload", "microphone"],
                type="filepath",
                label="Speaker Reference Voice",
                value="https://storage.googleapis.com/chatterbox-demo-samples/turbo/2.wav"
            )
            
            gr.Markdown("**Speaker Segments:**")
            
            speaker_text_1 = gr.Textbox(
                value="Thanks for having me! I'm excited to share my insights on this topic.",
                label="Speaker Segment 1",
                max_lines=3
            )
            speaker_text_2 = gr.Textbox(
                value="Well, the key thing to understand is that innovation comes from collaboration.",
                label="Speaker Segment 2",
                max_lines=3
            )
            speaker_text_3 = gr.Textbox(
                value="Absolutely! For example, when we implemented this approach, we saw immediate results.",
                label="Speaker Segment 3",
                max_lines=3
            )
            speaker_text_4 = gr.Textbox(
                value="I think the most important takeaway is to stay curious and keep learning.",
                label="Speaker Segment 4",
                max_lines=3
            )
            speaker_text_5 = gr.Textbox(
                value="Thanks for having me! This was a great conversation.",
                label="Speaker Segment 5",
                max_lines=3
            )
            
            # speaker_add_btn = gr.Button("➕ Add Speaker Segment", size="sm")
    
    # Event Tags (Shared)
    gr.Markdown("**Insert Event Tags:**")
    with gr.Row(elem_classes=["tag-container"]):
        for tag in EVENT_TAGS:
            gr.Button(tag, elem_classes=["tag-btn"])
    
    # Generate Button
    generate_btn = gr.Button("🎙️ Generate Podcast", variant="primary", size="lg")
    
    # Output Section
    with gr.Row():
        with gr.Column():
            audio_output = gr.Audio(label="Generated Podcast")
            status_output = gr.Textbox(label="Status", interactive=False)
        
        with gr.Column():
            with gr.Accordion("Advanced Options", open=False):
                seed_num = gr.Number(value=0, label="Random seed (0 for random)")
                temp = gr.Slider(0.05, 2.0, step=.05, label="Temperature", value=0.8)
                top_p = gr.Slider(0.00, 1.00, step=0.01, label="Top P", value=0.95)
                top_k = gr.Slider(0, 1000, step=10, label="Top K", value=1000)
                repetition_penalty = gr.Slider(1.00, 2.00, step=0.05, label="Repetition Penalty", value=1.2)
                min_p = gr.Slider(0.00, 1.00, step=0.01, label="Min P (Set to 0 to disable)", value=0.00)
                norm_loudness = gr.Checkbox(value=True, label="Normalize Loudness (-27 LUFS)")
    
    # Generate podcast
    generate_btn.click(
        fn=generate_podcast,
        inputs=[
            host_ref_audio,
            speaker_ref_audio,
            host_text_1, host_text_2, host_text_3, host_text_4, host_text_5,
            speaker_text_1, speaker_text_2, speaker_text_3, speaker_text_4, speaker_text_5,
            temp,
            seed_num,
            min_p,
            top_p,
            top_k,
            repetition_penalty,
            norm_loudness,
        ],
        outputs=[audio_output, status_output],
    )

if __name__ == "__main__":
    demo.queue().launch(
        mcp_server=False,
        css=CUSTOM_CSS,
        ssr_mode=False
    )