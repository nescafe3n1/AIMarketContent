from flask import Flask, request, jsonify, render_template
from openai import OpenAI
import json
import os

app = Flask(__name__)

# --- Configuration & Initialization ---
# Get API Key from environment variable
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
if not OPENAI_API_KEY:
    print("FATAL: OPENAI_API_KEY not set. Cannot run the model.")

# Initialize the OpenAI Client
try:
    client = OpenAI(api_key=OPENAI_API_KEY)
except Exception as e:
    print(f"Error initializing OpenAI Client: {e}")
    client = None

# --- Core Business Logic: The Master Prompt ---

def generate_creative_prompt(brief):
    """
    Constructs the detailed prompt for the LLM based on the marketer's brief,
    including tone, constraints, and compliance rules.
    """
    industry = brief.get('industry', 'General')
    platform = brief.get('platform', 'Meta/Facebook')
    objective = brief.get('objective', 'Awareness')
    audience = brief.get('audience', 'All Adults')
    message = brief.get('message', 'Product X is great.')

    # 1. Tone and Disclaimer Logic (Crucial for regulated industries)
    tone_and_rules = ""
    disclaimer_note = ""

    if industry in ['Healthcare', 'Finance']:
        tone_and_rules = (
            "**STRICT REGULATED MODE:** The tone must be professional, empathetic, and extremely cautious. "
            "ABSOLUTELY AVOID making absolute or guaranteed outcome claims. Focus on empowerment, education, "
            "and suggestions to 'consult a professional' or 'learn more'. The language must be stigma-aware."
        )
        disclaimer_note = (
            "NOTE: This creative is in a sensitive category. The output MUST include a prominent legal or "
            "medical disclaimer such as: 'Consult your doctor before starting any treatment,' or 'Not financial advice. "
            "Investing involves risk.' Generate a specific disclaimer."
        )
    else:
        # Default for e-commerce, SaaS, etc.
        tone_and_rules = (
            f"**STANDARD MARKETING MODE:** The tone should be engaging, clear, and action-oriented. "
            "Adopt the typical brand norms for a competitive {industry} company."
        )

    # 2. Platform Constraint Logic
    platform_constraints = {
        'Meta/Facebook': {'headline_max': 40, 'body_max': 125, 'aspect_ratio': '1:1 or 4:5'},
        'TikTok/Reels': {'headline_max': 70, 'body_max': 150, 'aspect_ratio': '9:16'},
        'LinkedIn': {'headline_max': 70, 'body_max': 250, 'aspect_ratio': '1.91:1'},
        'Google Ads': {'headline_max': 30, 'body_max': 90, 'aspect_ratio': '1.91:1 or 1:1'},
    }
    constraints = platform_constraints.get(platform, platform_constraints['Meta/Facebook'])

    # 3. The Full Master Prompt
    system_instruction = (
        f"You are an expert Marketing Creative Director AI. Your task is to generate exactly 5 variations of a complete "
        f"marketing creative package for the platform '{platform}'. "
        f"**Follow all rules and constraints strictly.**"
    )

    prompt = f"""
    **CORE CAMPAIGN BRIEF:**
    * **Industry/Category:** {industry}
    * **Target Platform:** {platform}
    * **Objective:** {objective} (Focus: {objective} funnel stage)
    * **Target Audience:** {audience}
    * **Key Message/Angle:** {message}

    **TONE & COMPLIANCE RULES:**
    {tone_and_rules}

    **PLATFORM & FORMAT CONSTRAINTS ({platform}):**
    * **Headline/Primary Text:** Max {constraints['headline_max']} characters (Generate exactly 5 distinct options)
    * **Body/Primary Text:** Max {constraints['body_max']} characters (Generate exactly 5 distinct options)
    * **Call-to-Action (CTA):** Generate exactly 5 specific, high-intent button text options (e.g., 'Learn More', 'Book Now', 'Apply').

    **VISUAL ASSET INSTRUCTION:**
    * Generate exactly 5 concrete, high-quality, non-watermarked image prompts for a designer or image generator.
    * The suggested aspect ratio for these visuals is: **{constraints['aspect_ratio']}**.
    * The visuals must be realistic, on-brand for {industry}, and supportive of the Key Message.

    **DISCLAIMER & RISK ANALYSIS:**
    {disclaimer_note}

    **OUTPUT FORMAT INSTRUCTIONS:**
    Provide your output as a single, clean JSON object.
    
    {{
      "creatives": [
        {{
          "id": "A",
          "headline": "...",
          "body": "...",
          "cta": "...",
          "image_prompt": "...",
          "clarity_score": "..." // Use a simple label like 'Safe & Clear', 'Aggressive / Risky', 'Low Clarity'
        }},
        // ... more creative objects B, C, D, E (exactly 5 total)
      ],
      "compliance_notes": [
        "Note 1",
        "Note 2"
      ],
      "suggested_disclaimer_text": "..." // A specific, ready-to-use disclaimer text.
    }}
    """
    return system_instruction, prompt

# --- Flask Routes ---

@app.route('/')
def index():
    """Renders the marketer-facing input form."""
    return render_template('index.html')

@app.route('/generate', methods=['POST'])
def generate_creative():
    """Handles the form submission and calls the OpenAI LLM."""
    if not client:
        return jsonify({"error": "AI client not initialized. Check API Key."}), 500

    brief = request.get_json()
    
    # 1. Build the LLM Master Prompt
    system_instruction, user_prompt = generate_creative_prompt(brief)
    
    # 2. Call the OpenAI API (Using json_object response format)
    try:
        response = client.chat.completions.create(
            model='gpt-4o',
            messages=[
                {"role": "system", "content": system_instruction},
                {"role": "user", "content": user_prompt}
            ],
            response_format={"type": "json_object"} # Crucial for structured output
        )
        
        raw_json_text = response.choices[0].message.content
        
        # Validate the JSON before sending it back
        json.loads(raw_json_text)
        
        # Send the raw JSON text back to the frontend
        return jsonify(raw_json_text)

    except Exception as e:
        # Catch and report any API errors
        return jsonify({"error": f"LLM Generation Error (OpenAI): {e}"}), 500

if __name__ == '__main__':
    # Run the Flask app
    app.run(debug=True)