Here's your Q3 sales dashboard for the shoe shop.

{% card title="Q3 Sales Dashboard" %}
{% grid cols=3 gap="md" %}
{% stat label="Total Revenue" value="$42,800" change="+8.2%" trend="up" /%}
{% stat label="Units Sold" value="1,240" change="+5.7%" trend="up" /%}
{% stat label="Avg. Order Value" value="$68" change="+2.4%" trend="up" /%}
{% /grid %}

{% chart 
  type="line" 
  title="Monthly Revenue"
  labels={["Jul", "Aug", "Sep"]} 
  values={[13200, 14500, 15100]} 
/%}

{% table 
  headers={["Product", "Units Sold", "Revenue"]}
  rows={[
    ["Trailblazer Hiking Boots", "180", "$3,240"],
    ["Urban Runner Sneakers", "165", "$2,970"],
    ["Classic Leather Loafers", "142", "$2,556"],
    ["Canvas Slip-ons", "138", "$1,656"],
    ["Waterproof Work Boots", "120", "$2,160"]
  ]}
  caption="Top Performing Products"
/%}
{% /card %}